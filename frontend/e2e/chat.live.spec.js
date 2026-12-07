import { expect, test } from "@playwright/test";
import { E2E_ADVISOR, E2E_STUDENT } from "./support/accounts.mjs";

/**
 * Live chat between two signed-in people, end to end (SCRUM-199): a student and
 * an advisor in two separate browser contexts, against the real API.
 *
 * The app pushes a new message over GET /chat/stream and only polls every 4 s
 * while that stream is down. So each arrival is asserted inside LIVE_MS, which is
 * under one poll interval: a message that shows up in time came through the
 * stream, and the spec also checks that each page really opened the stream.
 * Pages are never reloaded once they are on /messages (a window marker proves it).
 */
const API_URL = process.env.VITE_API_URL ?? "http://localhost:8080";
const LIVE_MS = 3_000;

const unique = (label) => `${label} ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

async function apiSignIn(request, account) {
  const response = await request.post(`${API_URL}/auth/login`, {
    data: { email: account.email, password: account.password },
  });
  expect(response.status()).toBe(200);
  return response.json();
}

/** A student who has not finished the fingerprint is sent to onboarding, so finish it first. */
async function apiCompleteOnboarding(request, session) {
  const response = await request.post(`${API_URL}/students/${session.profileId}/fingerprint`, {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  expect(response.status()).toBe(200);
}

async function signInThroughUi(page, account) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  const signedIn = page.waitForResponse(
    (response) => response.url().endsWith("/auth/login") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  expect((await signedIn).status()).toBe(200);
  // The session is stored once the app has moved on; going to another URL sooner would lose it.
  await expect(page).not.toHaveURL(/\/sign-in/);
}

/** Resolves once the page has opened the live stream and the server accepted it. */
function streamOpened(page) {
  return page.waitForResponse(
    (response) => response.url().includes("/chat/stream") && response.status() === 200,
    { timeout: 15_000 },
  );
}

/** Marks the document so a later check can tell the page was not reloaded. */
async function markPage(page) {
  await page.evaluate(() => {
    window.__noReload = true;
  });
}

async function expectNotReloaded(page) {
  expect(await page.evaluate(() => window.__noReload === true)).toBe(true);
}

/** The text as a bubble in the open thread (the conversation list repeats it as a preview). */
function inThread(page, text) {
  return page.getByTestId("thread-scroll").getByText(text);
}

async function sendInThread(page, name, text) {
  await page.getByLabel(`Message ${name}`).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(inThread(page, text)).toBeVisible();
}

test.describe("live chat", () => {
  test("a message and its reply arrive in the other browser without a reload", async ({ browser, request }) => {
    // Arrange: two browser contexts, one signed-in account each
    const student = await apiSignIn(request, E2E_STUDENT);
    await apiCompleteOnboarding(request, student);
    const studentContext = await browser.newContext();
    const advisorContext = await browser.newContext();
    const studentPage = await studentContext.newPage();
    const advisorPage = await advisorContext.newPage();
    const first = unique("Hello from the student");
    const reply = unique("Reply from the advisor");
    const second = unique("Follow-up from the student");

    try {
      const studentStream = streamOpened(studentPage);
      await signInThroughUi(studentPage, E2E_STUDENT);
      await studentPage.goto("/messages");
      await expect(studentPage.getByRole("button", { name: "New message" })).toBeVisible();
      await studentStream;
      await markPage(studentPage);

      // The advisor waits on their own home page, not on /messages, so the nav badge is what shows the news.
      const advisorStream = streamOpened(advisorPage);
      await signInThroughUi(advisorPage, E2E_ADVISOR);
      await expect(advisorPage).toHaveURL(/\/advisor$/);
      await advisorStream;
      await markPage(advisorPage);
      const messagesLink = advisorPage.getByRole("link", { name: /^Messages/ });
      await expect(messagesLink).toBeVisible();
      await expect(messagesLink).toHaveText("Messages");

      // Act: the student finds the advisor through New message and writes
      await studentPage.getByRole("button", { name: "New message" }).click();
      await studentPage.getByLabel("Search people").fill(E2E_ADVISOR.name);
      await studentPage.getByRole("button", { name: new RegExp(E2E_ADVISOR.name) }).click();
      await expect(studentPage.getByLabel(`Message ${E2E_ADVISOR.name}`)).toBeVisible();
      await sendInThread(studentPage, E2E_ADVISOR.name, first);

      // Assert: the advisor's nav badge lights up before they open anything
      await expect(messagesLink).toHaveText(/Messages\s*[1-9]/, { timeout: LIVE_MS });

      // Act: the advisor opens the thread from the nav, still without a reload
      await messagesLink.click();
      await advisorPage.getByRole("link", { name: new RegExp(E2E_STUDENT.name) }).first().click();
      await expect(inThread(advisorPage, first)).toBeVisible({ timeout: LIVE_MS });
      await expect(messagesLink).toHaveText("Messages", { timeout: LIVE_MS });

      // Act: the advisor replies; Assert: it reaches the student's open thread live
      await sendInThread(advisorPage, E2E_STUDENT.name, reply);
      await expect(inThread(studentPage, reply)).toBeVisible({ timeout: LIVE_MS });

      // Act: the student writes again; Assert: it reaches the advisor's open thread live
      await sendInThread(studentPage, E2E_ADVISOR.name, second);
      await expect(inThread(advisorPage, second)).toBeVisible({ timeout: LIVE_MS });

      await expectNotReloaded(studentPage);
      await expectNotReloaded(advisorPage);
    } finally {
      await studentContext.close();
      await advisorContext.close();
    }
  });
});
