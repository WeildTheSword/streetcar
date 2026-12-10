import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const HIRING = {
  totalApplications: 5,
  totalAlumni: 3,
  studentApplications: [
    { company: "Goldman Sachs", applications: 4, interviews: 2, offers: 1 },
    { company: "Stifel", applications: 1, interviews: 0, offers: 0 },
  ],
  alumniEmployers: [{ employer: "JPMorgan", alumni: 2 }],
  alumniCities: [{ city: "New York, NY", alumni: 3 }],
};
const OUTCOMES = {
  total: 7,
  funnel: { applied: 3, interview: 2, offer: 1, rejected: 1 },
  offerRate: 14,
  offers: [{ studentId: 3, studentName: "Morgan Thibodaux", company: "Goldman Sachs", roleTitle: "Analyst", appliedOn: "2026-10-20" }],
  byStudent: [{ studentId: 3, studentName: "Morgan Thibodaux", applications: 4, interviews: 2, offers: 1 }],
};
const DETAIL = { id: 3, name: "Morgan Thibodaux", email: "m@tulane.edu", submissions: [], conversations: [], appointments: [] };

describe("advisor students: insights", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("tab=insights shows the hero, Hiring selected, three tiles and the bars", async () => {
    // Arrange
    mockApi({ "GET /advisor/insights/hiring": json(HIRING) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students?tab=insights" });

    // Assert
    expect(await screen.findByText("Goldman Sachs")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "INSIGHTS." })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Insights" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Hiring" })).toBeSelected();
    expect(screen.getAllByTestId("stat-tile")).toHaveLength(3);
    expect(screen.getByText("Student applications")).toBeOnTheScreen();
    expect(screen.getByText("Companies")).toBeOnTheScreen();
    expect(screen.getByText("Alumni on Streetcar")).toBeOnTheScreen();
    expect(screen.getByText("2 interviews · 1 offer")).toBeOnTheScreen();
    expect(screen.getAllByTestId("bar-fill").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("JPMorgan")).toBeOnTheScreen();
    expect(screen.getByText("New York, NY")).toBeOnTheScreen();
  });

  test("an empty hiring view says so for each list", async () => {
    // Arrange
    mockApi({
      "GET /advisor/insights/hiring": json({ totalApplications: 0, totalAlumni: 0, studentApplications: [], alumniEmployers: [], alumniCities: [] }),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students?tab=insights" });

    // Assert
    expect(await screen.findByText("No student has tracked an application yet.")).toBeOnTheScreen();
    expect(screen.getByText("No alumni employers on file.")).toBeOnTheScreen();
    expect(screen.getByText("No alumni cities on file.")).toBeOnTheScreen();
  });

  test("Outcomes shows six funnel tiles in rows of three, the offers and the by-student rows", async () => {
    // Arrange
    mockApi({ "GET /advisor/insights/hiring": json(HIRING), "GET /advisor/insights/outcomes": json(OUTCOMES) });
    await renderApp({ session: ADVISOR, url: "/advisor/students?tab=insights" });
    await screen.findByText("Goldman Sachs");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Outcomes" }));

    // Assert
    expect(await screen.findByText("14%")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Outcomes" })).toBeSelected();
    expect(screen.getAllByTestId("stat-tile")).toHaveLength(6);
    expect(screen.getAllByTestId("tile-row")).toHaveLength(2);
    expect(screen.getByText("Offer rate")).toBeOnTheScreen();
    expect(screen.getByText("Goldman Sachs · Analyst")).toBeOnTheScreen();
    expect(screen.getByText("4 applications · 2 interviews · 1 offer")).toBeOnTheScreen();
  });

  test("an offer's name opens the student's record", async () => {
    // Arrange
    mockApi({ "GET /advisor/insights/hiring": json(HIRING), "GET /advisor/insights/outcomes": json(OUTCOMES), "GET /advisor/students/3": json(DETAIL) });
    await renderApp({ session: ADVISOR, url: "/advisor/students?tab=insights" });
    await screen.findByText("Goldman Sachs");
    await fireEvent.press(screen.getByRole("button", { name: "Outcomes" }));
    await screen.findByText("14%");

    // Act
    await fireEvent.press(screen.getAllByRole("link", { name: "Open Morgan Thibodaux" })[0]);

    // Assert
    expect(await screen.findByText("No profiles submitted yet.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/student");
  });

  test("Insights on the Students segments stays on the tab and writes ?tab=insights", async () => {
    // Arrange
    mockApi({
      "GET /advisor/reports/students": json([]),
      "GET /advisor/insights/hiring": json(HIRING),
    });
    await renderApp({ session: ADVISOR, url: "/advisor/students" });
    await screen.findByText("No student accounts yet.");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Insights" }));

    // Assert
    expect(await screen.findByText("Goldman Sachs")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor/students");
    expect(screen).toHaveSearchParams({ tab: "insights" });
  });

  test("a count of one reads singular in the company rows", async () => {
    // Arrange
    const one = { ...HIRING, studentApplications: [{ company: "Stifel", applications: 1, interviews: 1, offers: 1 }] };
    mockApi({ "GET /advisor/insights/hiring": json(one) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students?tab=insights" });

    // Assert
    expect(await screen.findByText("1 interview · 1 offer")).toBeOnTheScreen();
  });
});
