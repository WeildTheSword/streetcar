import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { todayIsoDate } from "../components/advisor/format";

describe("advisor performance", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("performance shows the numbers and marks the current week", async () => {
    // Arrange
    const today = todayIsoDate();
    mockApi({
      "GET /advisor/insights/performance": json({
        appointmentsTotal: 6, completed: 4, upcoming: 2, thisWeek: 1, students: 5, studentsSeen: 3, coveragePercent: 60,
        weeks: [{ weekStart: today, appointments: 1 }, { weekStart: "2020-01-06", appointments: 2 }],
      }),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/performance" });

    // Assert
    expect(await screen.findByText("60%")).toBeOnTheScreen();
    expect(screen.getByText("3 of 5 students seen")).toBeOnTheScreen();
    expect(screen.getByText("4 completed")).toBeOnTheScreen();
    expect(screen.getByText(/^This week · /)).toBeOnTheScreen();
    expect(screen.getByText(/^Week of Jan 6, 2020/)).toBeOnTheScreen();
  });
});
