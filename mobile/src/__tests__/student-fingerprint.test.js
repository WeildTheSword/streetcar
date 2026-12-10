import { screen, waitFor } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const PORTAL = {
  id: "morgan",
  name: "Morgan Lee",
  major: "Finance + CS",
  year: "Junior",
  gpa: 3.7,
  targetRole: "Investment Banking Analyst",
  matchPercent: 82,
  matchBasis: "Matched on coursework and GPA.",
  adjacentPaths: [],
  weeklyActions: [],
  firms: [],
  courses: [],
};

/* the fingerprint page is now Your record in the account sheet (SCRUM-254); what it shows is in account-sheet.test.js */
describe("the old fingerprint page", () => {
  test("opens the account sheet on Your record", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/onboarding": json(null, 204),
      "GET /me/completed-courses": json([]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });

    // Assert
    expect(await screen.findByRole("header", { name: "YOUR RECORD." })).toBeOnTheScreen();
    expect(await screen.findByText("Strongest path: Investment Banking Analyst, 82%")).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname("/account"));
    expect(screen).toHaveSearchParams({ view: "record" });
  });
});
