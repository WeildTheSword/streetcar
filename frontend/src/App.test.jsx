import { StrictMode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "./App";
import { leaveGoogleMarker } from "@/auth/googleMarker";
import { resetConnectionStatus } from "@/services/connectionStatus";
import { API_URL, setAuthToken } from "@/services/httpClient";

// Each page the route table names is a stub that says which page it is, so a
// test reads which page an address rendered without loading the page itself.
const page = vi.hoisted(() => (name) => ({ [name]: () => `${name} page` }));
vi.mock("@/pages/StudentDashboard", () => page("StudentDashboard"));
vi.mock("@/pages/StudentCoursesPage", () => page("StudentCoursesPage"));
vi.mock("@/pages/StudentSchedulePage", () => page("StudentSchedulePage"));
vi.mock("@/pages/StudentResumePage", () => page("StudentResumePage"));
vi.mock("@/pages/StudentApplicationsPage", () => page("StudentApplicationsPage"));
vi.mock("@/pages/AdvisorDashboard", () => page("AdvisorDashboard"));
vi.mock("@/pages/AdvisorAppointmentsPage", () => page("AdvisorAppointmentsPage"));
vi.mock("@/pages/AdvisorLogsPage", () => page("AdvisorLogsPage"));
vi.mock("@/pages/AdvisorStudentsPage", () => page("AdvisorStudentsPage"));
vi.mock("@/pages/AdvisorTrendsPage", () => page("AdvisorTrendsPage"));
vi.mock("@/pages/AccountPage", () => page("AccountPage"));
vi.mock("@/pages/SubmissionsPage", () => ({ default: () => "SubmissionsPage page" }));
vi.mock("@/pages/MessagesPage", async () => {
  const { useParams } = await import("react-router-dom");
  return {
    MessagesPage: function MessagesPage({ filter }) {
      const { conversationId } = useParams();
      return `MessagesPage page${filter ? ` [${filter}]` : ""}${conversationId ? ` (thread ${conversationId})` : ""}`;
    },
  };
});

const renderAt = async (url) => {
  window.history.replaceState(null, "", url);
  await act(async () => render(<StrictMode><App /></StrictMode>));
};

// Only /auth/me answers. The pages behind it are told 500, and render their own error.
const serveProfile = (profile) =>
  vi.stubGlobal("fetch", vi.fn((url) => {
    const known = url === `${API_URL}/auth/me`;
    return Promise.resolve({
      ok: known,
      status: known ? 200 : 500,
      json: () => Promise.resolve(known ? profile : {}),
    });
  }));

describe("App", () => {
  beforeEach(() => {
    sessionStorage.clear();
    setAuthToken(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
    act(() => resetConnectionStatus());
  });

  test("sends someone who is not signed in to the welcome", async () => {
    // Arrange
    serveProfile({});

    // Act
    await renderAt("/");

    // Assert
    expect(window.location.pathname).toBe("/start");
    expect(document.querySelector("h1")?.textContent).toContain("Find your path to the right job");
  });

  test("renders the callback to someone who is not signed in", async () => {
    // Arrange
    serveProfile({});

    // Act
    await renderAt("/auth/callback#error=access_denied");

    // Assert
    expect(window.location.pathname).toBe("/auth/callback");
    expect(document.querySelector("[role=alert]")).not.toBeNull();
  });

  test.each([
    ["someone who is not signed in", null],
    ["a signed-in student", "STUDENT"],
  ])("renders the home screen guide at /mobile to %s", async (_, role) => {
    // Arrange
    serveProfile(role ? { role, onboarded: true } : {});
    if (role) {
      sessionStorage.setItem("streetcar.session", JSON.stringify({
        token: "header.payload.signature", role, onboarded: true,
        profileId: "someone", displayName: "Alex Rivera", initials: "AR", subtitle: "",
      }));
    }

    // Act
    await renderAt("/mobile");

    // Assert
    expect(window.location.pathname).toBe("/mobile");
    expect(document.querySelector("h1")?.textContent).toBe("Open this on your phone.");
  });

  test.each([
    ["STUDENT", true, "/student"],
    ["STUDENT", false, "/onboarding"],
    ["ADVISOR", true, "/advisor"],
    ["ALUMNI", true, "/messages"],
  ])("a Google sign-in as %s (onboarded: %s) lands on %s", async (role, onboarded, home) => {
    // Arrange
    leaveGoogleMarker();
    serveProfile({ role, onboarded, profileId: "someone", displayName: "Alex Rivera", initials: "AR", subtitle: "" });

    // Act
    await renderAt("/auth/callback#access_token=header.payload.signature");

    // Assert
    await waitFor(() => expect(window.location.pathname).toBe(home));
  });

  describe("the route table", () => {
    const signInAs = (role) => {
      serveProfile({});
      sessionStorage.setItem("streetcar.session", JSON.stringify({
        token: "header.payload.signature", role, onboarded: true,
        profileId: "someone", displayName: "Alex Rivera", initials: "AR", subtitle: "",
      }));
    };
    const here = () => `${window.location.pathname}${window.location.search}${window.location.hash}`;

    // Opens `url` as `role` and checks where it ended up and which page shows.
    // A redirect replaces the old address, so the history does not grow.
    const expectRoute = async (role, url, address, shown) => {
      // Arrange
      signInAs(role);
      const before = window.history.length;

      // Act
      await renderAt(url);

      // Assert
      await waitFor(() => expect(here()).toBe(address));
      expect(await screen.findByText(shown)).toBeInTheDocument();
      expect(window.history.length).toBe(before);
    };

    test("/student renders My Path for a student", () =>
      expectRoute("STUDENT", "/student", "/student", "StudentDashboard page"));

    test.each([
      ["/student/courses", "StudentCoursesPage page"],
      ["/student/courses?term=202710&tab=catalogue", "StudentCoursesPage page"],
      ["/student/courses?tab=schedule", "StudentSchedulePage page"],
      ["/student/courses?tab=nonsense", "StudentCoursesPage page"],
    ])("/student/courses through its switch: %s renders %s", (url, shown) =>
      expectRoute("STUDENT", url, url, shown));

    test.each([
      ["/student/resume", "StudentResumePage page"],
      ["/student/applications", "StudentApplicationsPage page"],
    ])("%s renders its unchanged page", (url, shown) => expectRoute("STUDENT", url, url, shown));

    test("/student/schedule redirects to the Courses schedule tab", () =>
      expectRoute("STUDENT", "/student/schedule", "/student/courses?tab=schedule", "StudentSchedulePage page"));

    test("/student/alumni redirects to the Alumni filter of Messages", () =>
      expectRoute("STUDENT", "/student/alumni", "/messages/alumni", "MessagesPage page [alumni]"));

    test("/student/appointments redirects to the sessions on My Path", () =>
      expectRoute("STUDENT", "/student/appointments", "/student#sessions", "StudentDashboard page"));

    test("/student/fingerprint redirects to My Path with the record panel", () =>
      expectRoute("STUDENT", "/student/fingerprint", "/student?panel=record", "StudentDashboard page"));

    test.each([
      ["STUDENT", "/messages", "MessagesPage page"],
      ["STUDENT", "/messages/alumni", "MessagesPage page [alumni]"],
      ["ADVISOR", "/messages/alumni", "MessagesPage page [alumni]"],
      ["ALUMNI", "/messages/alumni", "MessagesPage page"],
      ["STUDENT", "/messages/advisors", "MessagesPage page [advisors]"],
      ["ADVISOR", "/messages/students", "MessagesPage page [students]"],
      ["ADVISOR", "/messages?in=alumni", "MessagesPage page [alumni]"],
      ["STUDENT", "/messages/12", "MessagesPage page (thread 12)"],
      ["ADVISOR", "/messages/12?in=students", "MessagesPage page [students] (thread 12)"],
      ["ALUMNI", "/messages", "MessagesPage page"],
    ])("/messages through its switch: a %s at %s sees %s", (role, url, shown) =>
      expectRoute(role, url, url, shown));

    test.each([
      ["/advisor", "AdvisorDashboard page"],
      ["/advisor?view=sessions", "AdvisorAppointmentsPage page"],
      ["/advisor?view=activity", "AdvisorLogsPage page"],
      ["/advisor?view=nonsense", "AdvisorDashboard page"],
    ])("/advisor through its switch: %s renders %s", (url, shown) => expectRoute("ADVISOR", url, url, shown));

    test.each([
      ["/advisor/students", "AdvisorStudentsPage page"],
      ["/advisor/students?tab=roster&student=42", "AdvisorStudentsPage page"],
      ["/advisor/students?tab=profiles", "SubmissionsPage page"],
      ["/advisor/students?tab=insights", "AdvisorTrendsPage page"],
      ["/advisor/students?tab=nonsense", "AdvisorStudentsPage page"],
    ])("/advisor/students through its switch: %s renders %s", (url, shown) =>
      expectRoute("ADVISOR", url, url, shown));

    test.each(["/advisor/appointments", "/advisor/performance"])("%s redirects to the sessions view", (url) =>
      expectRoute("ADVISOR", url, "/advisor?view=sessions", "AdvisorAppointmentsPage page"));

    test("/advisor/logs redirects to the activity view", () =>
      expectRoute("ADVISOR", "/advisor/logs", "/advisor?view=activity", "AdvisorLogsPage page"));

    test("/advisor/trends redirects to the Insights tab", () =>
      expectRoute("ADVISOR", "/advisor/trends", "/advisor/students?tab=insights", "AdvisorTrendsPage page"));

    test("/advisor/outcomes redirects to the Insights tab with Outcomes shown", () =>
      expectRoute("ADVISOR", "/advisor/outcomes", "/advisor/students?tab=insights&view=outcomes", "AdvisorTrendsPage page"));

    test("/advisor/reports redirects to the Roster tab", () =>
      expectRoute("ADVISOR", "/advisor/reports", "/advisor/students?tab=roster", "AdvisorStudentsPage page"));

    test("/advisor/alumni redirects to the Alumni filter of Messages", () =>
      expectRoute("ADVISOR", "/advisor/alumni", "/messages/alumni", "MessagesPage page [alumni]"));

    test.each([
      ["STUDENT", "/student?panel=account", "StudentDashboard page"],
      ["ADVISOR", "/advisor?panel=account", "AdvisorDashboard page"],
    ])("/account for a %s redirects to %s", (role, address, shown) =>
      expectRoute(role, "/account", address, shown));

    test("/account for an alum renders the Me page", () =>
      expectRoute("ALUMNI", "/account", "/account", "AccountPage page"));

    test("/profiles for a student redirects to My Path with the academic panel", () =>
      expectRoute("STUDENT", "/profiles", "/student?panel=academic", "StudentDashboard page"));

    test("/profiles for an advisor redirects to the Profiles tab", () =>
      expectRoute("ADVISOR", "/profiles", "/advisor/students?tab=profiles", "SubmissionsPage page"));

    test("/profiles for an alum redirects to Messages", () =>
      expectRoute("ALUMNI", "/profiles", "/messages", "MessagesPage page"));

    test("/ lands an alum on Messages", () => expectRoute("ALUMNI", "/", "/messages", "MessagesPage page"));
  });
});
