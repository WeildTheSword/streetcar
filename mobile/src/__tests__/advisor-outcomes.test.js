import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

describe("advisor outcomes", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("outcomes shows the funnel, and an offer's student opens their record", async () => {
    // Arrange
    mockApi({
      "GET /advisor/insights/outcomes": json({
        total: 7, funnel: { applied: 3, interview: 2, offer: 1, rejected: 1 }, offerRate: 14,
        offers: [{ studentId: 3, studentName: "Morgan Thibodaux", company: "Goldman Sachs", roleTitle: "Analyst", appliedOn: "2026-10-20" }],
        byStudent: [{ studentId: 3, studentName: "Morgan Thibodaux", applications: 4, interviews: 2, offers: 1 }],
      }),
      "GET /advisor/students/3": json({ id: 3, name: "Morgan Thibodaux", email: "m@tulane.edu", submissions: [], conversations: [], appointments: [] }),
    });
    await renderApp({ session: ADVISOR, url: "/advisor-records/outcomes" });
    expect(await screen.findByText("14%")).toBeOnTheScreen();
    expect(screen.getByText("4 applications · 2 interviews · 1 offers")).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getAllByRole("link", { name: "Open Morgan Thibodaux" })[0]);

    // Assert
    expect(await screen.findByText("No profiles submitted yet.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/student");
  });
});
