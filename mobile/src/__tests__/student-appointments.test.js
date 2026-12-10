import { screen, within } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const PORTAL = { id: "morgan", targetRole: "Investment Banking Analyst", matchPercent: 82, adjacentPaths: [], weeklyActions: [], firms: [], courses: [] };
const at = (days) => new Date(Date.now() + days * 86_400_000).toISOString();

describe("the old student appointments page", () => {
  test("opens My Path at Advising sessions, where the sessions now are", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([
        { id: 1, withId: 1, withName: "Bill Hudlow", startsAt: at(3), tags: ["Interview Thursday"] },
        { id: 2, withId: 1, withName: "Bill Hudlow", startsAt: at(-5), tags: [] },
      ]),
      "GET /me/alumni": json([]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/appointments" });

    // Assert
    const sessions = await screen.findByTestId("tour-target-sessions");
    expect(screen).toHavePathname("/student");
    expect(screen).toHaveSearchParams({ section: "sessions" });
    expect(screen.queryByRole("header", { name: "Appointments" })).toBeNull();
    expect(await within(sessions).findByText("1 booked · 1 past")).toBeOnTheScreen();
    expect(within(sessions).getByText("Interview Thursday")).toBeOnTheScreen();
  });
});
