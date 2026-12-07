import "@testing-library/jest-dom";
import { beforeEach, vi } from "vitest";
import { setWakeBudget } from "@/services/httpClient";

// A GET that gets no answer is retried for up to three minutes. No test waits that
// long: unless it says otherwise, the first failure is final.
beforeEach(() => setWakeBudget(0));

// Every signed-in page renders AppShell, whose Huddle polls GET /me/huddle.
// No page's test has an appointment under way, so the huddle answers "none"
// here; Huddle.test.jsx gives these mocks its own answers.
vi.mock("@/services/huddleService", () => ({
  fetchHuddle: vi.fn(() => Promise.resolve(null)),
  joinHuddle: vi.fn(() => Promise.resolve(null)),
  leaveHuddle: vi.fn(() => Promise.resolve(null)),
}));
