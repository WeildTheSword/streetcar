import { screen, waitFor, within } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

/* Monday Dec 7, 2026, 10:48 AM on the phone */
const NOW = new Date(2026, 11, 7, 10, 48);

const PERFORMANCE = {
  appointmentsTotal: 6, completed: 4, upcoming: 2, thisWeek: 1, students: 5, studentsSeen: 3, coveragePercent: 60,
  weeks: [{ weekStart: "2026-12-07", appointments: 1 }, { weekStart: "2026-11-30", appointments: 2 }],
};

describe("advisor performance, now in Sessions", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("the old performance page opens Sessions, with the numbers and the weeks", async () => {
    // Arrange
    jest.useFakeTimers({ now: NOW });
    mockApi({
      "GET /advisor/appointments": json([]),
      "GET /advisor/students": json([]),
      "GET /advisor/insights/performance": json(PERFORMANCE),
      "GET /me/huddle": json(null, 204),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/performance" });

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/advisor"));
    expect(screen).toHaveSearchParams({ view: "sessions" });
    expect(await screen.findByText("60%")).toBeOnTheScreen();
    expect(screen.getByText("3 of 5 students seen")).toBeOnTheScreen();
    expect(screen.getByText("4 completed")).toBeOnTheScreen();
    const weeks = screen.getByTestId("sessions-weeks");
    expect(within(weeks).getByText("This week · Dec 7")).toBeOnTheScreen();
    expect(within(weeks).getByText("Week of Nov 30")).toBeOnTheScreen();
  });
});
