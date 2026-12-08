import { expect, test } from "@playwright/test";
import { E2E_STUDENT } from "./support/accounts.mjs";

/** My Path greets the student by the time of day: "MORNING, RILEY." (SCRUM-210). */
const MY_PATH_GREETING = /^(MORNING|AFTERNOON|EVENING), /;

/**
 * Student flows, end to end against the real API (SCRUM-108).
 *
 * One thing about the backend shapes these tests. Onboarding is stored per
 * account (users.onboarded_at, SCRUM-190), so a student lands on /onboarding
 * or /student after signing in depending on whether that account has finished
 * it on this database. The tests read the sign-in response for that flag
 * rather than assume either answer, which is what lets them pass on a fresh
 * backend and again on the same one.
 */

// Made by accounts-ready.mjs before the run: no account is seeded for it.
const DEMO_STUDENT = { email: E2E_STUDENT.email, password: E2E_STUDENT.password };

/** A value no earlier run can have left behind. */
function unique(label) {
  return `${label} ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

/** Opens the welcome and takes "Get started" to the create-account form. */
async function openCreateAccount(page) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/start$/);
  await page.getByRole("tab", { name: "Get started" }).click();
  await expect(page.getByLabel("Name")).toBeVisible();
}

/** Opens the welcome and takes "I already have an account" to the log-in form. */
async function openStudentSignIn(page) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/start$/);
  await page.getByRole("tab", { name: "I already have an account" }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
}

/**
 * Submits the demo student's credentials on the open sign-in form and returns
 * the API's sign-in response, so a caller can tell where the app should route.
 */
async function submitDemoStudentSignIn(page) {
  await page.getByLabel("Email").fill(DEMO_STUDENT.email);
  await page.getByLabel("Password").fill(DEMO_STUDENT.password);
  const signInResponse = page.waitForResponse(
    (response) => response.url().endsWith("/auth/login") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  const response = await signInResponse;
  expect(response.status()).toBe(200);
  return response.json();
}

/**
 * A transcript reading, as POST /me/transcript answers it. The e2e backend has no
 * Anthropic key, so the real reader answers 503 there; the browser gets this canned
 * reading instead. Everything after it (the save, the stream, the scan) is real.
 */
const CANNED_READING = {
  courses: [
    { code: "FINE 3010", title: "Financial Management", term: "Fall 2024", grade: "A", credits: 3, status: "COMPLETED" },
    { code: "ACCN 2010", title: "Financial Accounting", term: "Fall 2024", grade: "A-", credits: 3, status: "COMPLETED" },
  ],
  terms: [],
};

/** Answers the transcript upload, and its CORS preflight, with CANNED_READING. */
async function stubTranscriptReading(page) {
  await page.route("**/me/transcript", (route) => {
    const request = route.request();
    const headers = {
      "Access-Control-Allow-Origin": request.headers().origin ?? "*",
      "Access-Control-Allow-Headers": "authorization, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    return route.fulfill({ status: 200, headers, contentType: "application/json", body: JSON.stringify(CANNED_READING) });
  });
}

/**
 * Drives the onboarding phases the way a student does: the profile form, then
 * the transcript upload (consent, a PDF, the review and "Save 2 courses"),
 * which opens the transcript phase. Its "Issue my ticket" button unlocks
 * once every saved row has streamed in, and the Ticket scan then offers
 * "Continue to my path".
 */
async function completeOnboarding(page) {
  await expect(page).toHaveURL(/\/onboarding$/);
  await stubTranscriptReading(page);
  await page.getByRole("button", { name: "Next: upload your transcript" }).click();

  await page.getByRole("checkbox", { name: /I authorize Streetcar to read my unofficial transcript/ }).check();
  await page.getByLabel("Choose your transcript PDF").setInputFiles({
    name: "unofficial-transcript.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n%%EOF\n"),
  });
  await page.getByRole("button", { name: "Save 2 courses" }).click();

  await expect(page.getByText("What happens next")).toBeVisible();
  await expect(page.getByText("FINE 3010")).toBeVisible();
  const build = page.getByRole("button", { name: "Issue my ticket" });
  await expect(build).toBeEnabled({ timeout: 15_000 });
  await build.click();

  const proceed = page.getByRole("button", { name: "Continue to my path" });
  await expect(proceed).toBeVisible({ timeout: 15_000 });
  await proceed.click();
}

test.describe("student flows", () => {
  for (const [label, viewport] of [
    ["a wide window", { width: 1440, height: 900 }],
    ["a phone", { width: 390, height: 844 }],
  ]) {
    test(`the welcome's six stand inside the sign-in card's sides on ${label}`, async ({ page }) => {
      // Arrange: signed out the page stands still, so the six are where they stay
      // (at /sign-in: on a phone /start opens as the phone app does, SCRUM-234)
      await page.setViewportSize(viewport);
      await page.goto("/sign-in");
      const card = await page.getByTestId("entry-card").boundingBox();
      // the card's corner radius as drawn: nobody may stand over a rounded corner
      // (wider than a phone the page is drawn at 90%, and the boxes are measured as drawn)
      const radius = await page
        .getByTestId("entry-card")
        .evaluate(
          (element) => parseFloat(getComputedStyle(element).borderTopLeftRadius) * (element.currentCSSZoom ?? 1),
        );

      // Act
      const people = page.getByTestId("line-person");
      await expect(people).toHaveCount(6);
      const boxes = await people.evaluateAll((all) => all.map((element) => element.getBoundingClientRect().toJSON()));

      // Assert
      for (const box of boxes) {
        expect(box.left).toBeGreaterThanOrEqual(card.x + radius - 0.5);
        expect(box.right).toBeLessThanOrEqual(card.x + card.width - radius + 0.5);
        // the lower half behind the card: its top edge crosses every one of them
        expect(box.top).toBeLessThan(card.y);
        expect(box.bottom).toBeGreaterThan(card.y);
      }
    });
  }

  test("the demo student signs in and lands on their own side", async ({ page }) => {
    // Arrange
    await openStudentSignIn(page);

    // Act
    const session = await submitDemoStudentSignIn(page);

    // Assert
    // A student who has not finished onboarding is routed to /onboarding first.
    // On a fresh backend that is this student; once any student has onboarded, it is
    // /student. The response says which applies, so the test holds either way.
    expect(session.role).toBe("STUDENT");
    if (session.onboarded) {
      await expect(page).toHaveURL(/\/student$/);
      await expect(page.getByRole("heading", { level: 1, name: MY_PATH_GREETING })).toBeVisible();
    } else {
      await expect(page).toHaveURL(/\/onboarding$/);
      await expect(page.getByRole("heading", { name: "Load your student profile" })).toBeVisible();
    }
  });

  test("a new student signs up, completes onboarding, and reaches the dashboard", async ({ page }) => {
    // Arrange
    const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const email = `e2e.student.${stamp}@tulane.edu`;
    const password = "streetcar-e2e";
    await openCreateAccount(page);

    // Act
    await page.getByLabel("Name").fill("Riley Playwright");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();

    // A new account makes its character first, then boards.
    await expect(page).toHaveURL(/\/character$/, { timeout: 15_000 });
    await page.getByRole("radio", { name: "Person 2", exact: true }).click();
    await page.getByRole("radiogroup", { name: "Clothes" }).getByRole("radio", { name: "Mint" }).click();
    await page.getByRole("button", { name: "This is me" }).click();
    await expect(page.getByRole("heading", { name: "Load your student profile" })).toBeVisible({
      timeout: 15_000,
    });
    // Dawn waits until onboarding is done.
    await expect(page.getByTestId("dawn-guide")).toHaveCount(0);
    await completeOnboarding(page);

    // Assert
    await expect(page).toHaveURL(/\/student$/);
    await expect(page.getByRole("heading", { level: 1, name: MY_PATH_GREETING })).toBeVisible();
  });

  test("a student creates an academic profile, edits it, and sees the change", async ({ page }) => {
    // Arrange
    await openStudentSignIn(page);
    const session = await submitDemoStudentSignIn(page);
    if (!session.onboarded) {
      // /profiles sits behind the onboarding gate, so a fresh backend needs this once.
      await completeOnboarding(page);
    }
    await expect(page).toHaveURL(/\/student$/);
    await page.goto("/profiles");
    await expect(page.getByRole("heading", { name: "Academic Profile" })).toBeVisible();

    const major = unique("E2E Major");
    const firstGoal = unique("E2E Goal");
    const editedGoal = unique("E2E Edited Goal");
    const createForm = page.locator("form").filter({ has: page.getByRole("button", { name: "Save profile" }) });

    // Act
    await createForm.getByLabel("GPA (0-4)").fill("3.42");
    await createForm.getByLabel("Completed courses (or None)").fill("CMPS 1500, CMPS 2200");
    await createForm.getByLabel("Major").fill(major);
    await createForm.getByLabel("Career goal").fill(firstGoal);
    await createForm.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Academic profile saved." })).toBeVisible();

    const created = page.getByRole("listitem").filter({ hasText: `${major}: ${firstGoal}` });
    await expect(created).toBeVisible();
    await created.getByRole("button", { name: "Edit" }).click();

    const editing = page.getByRole("listitem").filter({ has: page.getByRole("group", { name: "Edit profile" }) });
    await editing.getByLabel("Career goal").fill(editedGoal);
    await editing.getByLabel("GPA (0-4)").fill("3.71");
    await editing.getByRole("button", { name: "Save changes" }).click();

    // Assert
    const updated = page.getByRole("listitem").filter({ hasText: `${major}: ${editedGoal}` });
    await expect(updated).toBeVisible();
    await expect(updated).toContainText("GPA: 3.71");
    await expect(page.getByText(`${major}: ${firstGoal}`)).toHaveCount(0);

    // The edit reached the API, not only the list in memory.
    await page.reload();
    await expect(page.getByRole("listitem").filter({ hasText: `${major}: ${editedGoal}` })).toBeVisible();
  });
});
