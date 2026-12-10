import { act, fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

describe("advisor hiring trends", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("hiring trends shows the totals and a bar per company", async () => {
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
    expect(screen.getByText("2 interviews · 1 offers")).toBeOnTheScreen();
    expect(screen.getByText("JPMorgan")).toBeOnTheScreen();
    expect(screen.getByText("No alumni cities on file.")).toBeOnTheScreen();
    expect(screen.getByText("Alumni on Streetcar")).toBeOnTheScreen();
  });

  test("the back link on an insight page returns to the console", async () => {
    // Arrange
    mockApi({
      "GET /advisors/bill/dashboard": json({ advisor: { studentCount: 1, appointmentCount: 1 }, schedule: [] }),
      "GET /advisor/insights/hiring": json({ totalApplications: 0, totalAlumni: 0, studentApplications: [], alumniEmployers: [], alumniCities: [] }),
    });
    await renderApp({ session: ADVISOR, url: "/advisor" });
    /* Today no longer links here (SCRUM-257); Insights moves to the Students tab */
    await screen.findByRole("button", { name: "Your account" });
    await act(async () => {
      router.push("/advisor-records/trends");
    });
    expect(await screen.findByText("No student has tracked an application yet.")).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));

    // Assert
    expect(screen).toHavePathname("/advisor");
  });
});
