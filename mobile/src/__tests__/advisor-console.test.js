import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const DASH = {
  advisor: { studentCount: 3, appointmentCount: 4 },
  nextAppointment: { time: "2:00 PM" },
  nextStudent: {
    name: "Morgan Thibodaux", year: "Junior", major: "Finance", gpa: 3.6, targetRole: "Analyst", matchPercent: 82, matchBasis: "Strong fit",
    concerns: [], firms: [{ name: "Goldman Sachs" }],
    conversations: [{ name: "Jules Landry", initials: "JL", role: "VP", statusLabel: "Replied" }],
    strategies: [{ number: "01", text: "Rehearse the technicals" }],
  },
  schedule: [],
  updates: [],
  alumniRadar: [],
};

describe("the advisor console", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("shows the next student's conversations, top firm and strategies", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(DASH) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await screen.findByText("Morgan is talking to")).toBeOnTheScreen();
    expect(screen.getByText("Jules Landry")).toBeOnTheScreen();
    expect(screen.getByText("Goldman Sachs")).toBeOnTheScreen();
    expect(screen.getByText("82% fit")).toBeOnTheScreen();
    expect(screen.getByText("Rehearse the technicals")).toBeOnTheScreen();
  });

  test("a card links to each insight and record page", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(DASH), "GET /advisor/logs": json([]) });
    await renderApp({ session: ADVISOR, url: "/advisor" });
    const link = await screen.findByRole("link", { name: "Logs" });

    // Act
    await fireEvent.press(link);

    // Assert
    expect(await screen.findByText("No activity yet.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/logs");
  });
});
