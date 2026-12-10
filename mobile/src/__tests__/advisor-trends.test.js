import { screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

describe("advisor hiring trends (legacy route)", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("the old trends route redirects to Students Insights, Hiring", async () => {
    // Arrange
    mockApi({
      "GET /advisor/insights/hiring": json({
        totalApplications: 5,
        totalAlumni: 3,
        studentApplications: [{ company: "Goldman Sachs", applications: 4, interviews: 2, offers: 1 }],
        alumniEmployers: [{ employer: "JPMorgan", alumni: 2 }],
        alumniCities: [],
      }),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/trends" });

    // Assert
    expect(await screen.findByText("Goldman Sachs")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor/students");
    expect(screen).toHaveSearchParams({ tab: "insights" });
    expect(screen.getByText("2 interviews · 1 offers")).toBeOnTheScreen();
    expect(screen.getByText("JPMorgan")).toBeOnTheScreen();
    expect(screen.getByText("No alumni cities on file.")).toBeOnTheScreen();
    expect(screen.getByText("Alumni on Streetcar")).toBeOnTheScreen();
  });
});
