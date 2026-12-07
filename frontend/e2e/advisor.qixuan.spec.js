import { expect, test } from "@playwright/test";
import { E2E_ADVISOR, E2E_STUDENT } from "./support/accounts.mjs";

/**
 * Advisor flows, end to end against the real API (SCRUM-109).
 *
 * The test data each test needs is made by the test itself, straight through the
 * API with the demo student's token, and every submission carries a title no
 * earlier run can have used. So the suite passes on a fresh backend and again on
 * one an earlier run has already written to.
 */

// The API the app under test calls: the same VITE_API_URL fallback httpClient.js
// uses, so it is the :8080 backend playwright.config.js starts.
const API_URL = process.env.VITE_API_URL ?? "http://localhost:8080";

// Made by accounts-ready.mjs before the run: no account is seeded for them.
const DEMO_STUDENT = { email: E2E_STUDENT.email, password: E2E_STUDENT.password };
const DEMO_ADVISOR = { email: E2E_ADVISOR.email, password: E2E_ADVISOR.password };

/** A value no earlier run can have left behind. */
function unique(label) {
  return `${label} ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

/** Signs in through the API and returns its response: token, role, profileId, onboarded. */
async function apiSignIn(request, account) {
  const response = await request.post(`${API_URL}/auth/login`, { data: account });
  expect(response.status()).toBe(200);
  return response.json();
}

/** Saves an academic profile as the signed-in student and returns the stored record. */
async function apiCreateSubmission(request, token, major) {
  const response = await request.post(`${API_URL}/submissions`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      gpa: 3.5,
      completedCourses: "CMPS 1500, CMPS 2200",
      major,
      careerGoal: "E2E advisor review",
    },
  });
  expect(response.status()).toBe(201);
  return response.json();
}

/**
 * Marks the demo student's fingerprint as done, so /profiles is not held behind
 * the onboarding gate. Onboarding is shared, in-memory demo state, and finishing
 * it again on a backend where it is already done changes nothing.
 */
async function apiCompleteOnboarding(request, session) {
  const response = await request.post(`${API_URL}/students/${session.profileId}/fingerprint`, {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  expect(response.status()).toBe(200);
}

/**
 * Opens sign-in, picks a role on the chooser, switches its door to sign-in if it
 * opens on sign-up, and submits the account's credentials.
 */
async function signInThroughUi(page, roleLabel, account) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: new RegExp(`^${roleLabel}`) }).click();
  // Doors that allow sign-up open on it; the advisor and alumni doors open on sign-in.
  const toSignIn = page.getByRole("button", { name: "Already have an account? Sign in" });
  if (await toSignIn.isVisible()) await toSignIn.click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();

  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  const signInResponse = page.waitForResponse(
    (response) => response.url().endsWith("/auth/login") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  expect((await signInResponse).status()).toBe(200);
}

/** The list entry for one submission, found by its unique major. */
function submissionRow(page, major) {
  return page.getByRole("listitem").filter({ hasText: major });
}

test.describe("advisor flows", () => {
  test("the demo advisor signs in and sees the advisor dashboard", async ({ page }) => {
    // Arrange
    await page.goto("/sign-in");
    await page.getByRole("button", { name: /^Advisor/ }).click();
    // The advisor door opens on sign-in: advisor accounts are reserved emails, not a sign-up choice.
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();

    // Act
    await page.getByLabel("Email").fill(DEMO_ADVISOR.email);
    await page.getByLabel("Password").fill(DEMO_ADVISOR.password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    // Assert
    await expect(page).toHaveURL(/\/advisor$/);
    await expect(page.getByRole("heading", { name: "Advisor Portal" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your next upcoming appointment" })).toBeVisible();
  });

  test("an advisor deletes a submission and it disappears from the list", async ({ page, request }) => {
    // Arrange
    const student = await apiSignIn(request, DEMO_STUDENT);
    const major = unique("E2E Delete Me");
    await apiCreateSubmission(request, student.token, major);

    await signInThroughUi(page, "Advisor", DEMO_ADVISOR);
    await expect(page).toHaveURL(/\/advisor$/);
    await page.goto("/profiles");
    await expect(page.getByRole("heading", { name: "All Submitted Profiles" })).toBeVisible();
    const row = submissionRow(page, major);
    await expect(row).toBeVisible();

    // Act
    page.once("dialog", (dialog) => dialog.accept());
    const deleted = page.waitForResponse(
      (response) => response.url().includes("/submissions/") && response.request().method() === "DELETE",
    );
    await row.getByRole("button", { name: "Delete" }).click();
    const deleteResponse = await deleted;

    // Assert
    expect(deleteResponse.status()).toBe(204);
    await expect(submissionRow(page, major)).toHaveCount(0);

    // The delete reached the API, not only the list in memory.
    await page.reload();
    await expect(page.getByRole("heading", { name: "All Submitted Profiles" })).toBeVisible();
    await expect(page.getByText("Loading submissions…")).toHaveCount(0);
    await expect(submissionRow(page, major)).toHaveCount(0);
  });

  test("a student does not see the delete control and is redirected away from /advisor", async ({
    page,
    request,
  }) => {
    // Arrange
    const student = await apiSignIn(request, DEMO_STUDENT);
    await apiCompleteOnboarding(request, student);
    const major = unique("E2E Student Own");
    await apiCreateSubmission(request, student.token, major);

    await signInThroughUi(page, "Student", DEMO_STUDENT);
    await expect(page).toHaveURL(/\/student$/);

    // Act
    await page.goto("/profiles");
    const row = submissionRow(page, major);
    await row.waitFor();
    const editButtons = await row.getByRole("button", { name: "Edit" }).count();
    const deleteButtons = await page.getByRole("button", { name: "Delete" }).count();

    await page.goto("/advisor");

    // Assert
    // The row is the student's own and offers Edit, so the missing Delete is the
    // role check at work rather than an empty or unloaded list.
    expect(editButtons).toBe(1);
    expect(deleteButtons).toBe(0);
    await expect(page).toHaveURL(/\/student$/);
    await expect(page.getByRole("heading", { name: "My Path" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Advisor Portal" })).toHaveCount(0);
  });
});
