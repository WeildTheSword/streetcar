import { fireEvent, screen, within } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

/* rows as GET /advisor/reports/students returns them */
const ROWS = [
  { id: 3, name: "Morgan Thibodaux", email: "morgan@tulane.edu", classYear: "2027", submissions: 2, applications: 4, offers: 1, appointments: 3, conversations: 5, resume: true },
  { id: 4, name: "Riley Boudreaux", email: "riley@tulane.edu", classYear: null, submissions: 0, applications: 0, offers: 0, appointments: 0, conversations: 0, resume: false },
];
const DETAIL = {
  id: 3,
  name: "Morgan Thibodaux",
  email: "morgan@tulane.edu",
  classYear: "Junior",
  submissions: [{ id: 9, major: "Finance", careerGoal: "Investment Banking", gpa: 3.6, completedCourses: "FINE 3010", createdAt: "2026-11-01T15:00:00Z" }],
  applications: [{ id: 1, company: "Goldman Sachs", roleTitle: "Analyst", status: "interview", appliedOn: "2026-10-20", notes: "Referred by an alum" }],
  resume: { headline: "Finance and CS junior", summary: "Builds models.", experience: "", skills: "Excel", updatedAt: "2026-11-02T12:00:00Z" },
  conversations: [{ name: "Jules Landry", time: "2d", initials: "JL", role: "VP at Goldman", statusLabel: "Replied", snippet: "Happy to talk." }],
  appointments: [{ id: 5, startsAt: "2026-11-17T18:30:00Z", tags: ["First session"] }],
};
const PROFILE = { id: 7, gpa: 3.5, completedCourses: "CMPS 1500", major: "Finance + CS", careerGoal: "Investment Banking" };
const STARTED = {
  appointmentId: 77,
  startsAt: new Date().toISOString(),
  endsAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
  you: { id: 1, name: "Bill Hudlow", initials: "BH", role: "ADVISOR", character: null, joined: true },
  with: { id: 3, name: "Morgan Thibodaux", initials: "MT", role: "STUDENT", character: null, joined: false },
};

describe("advisor students: roster", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("the Students tab shows the hero, the three views and a card per student", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json(ROWS) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students" });

    // Assert
    expect(await screen.findByText("Morgan Thibodaux")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "STUDENTS." })).toBeOnTheScreen();
    expect(screen.getByText("2 ON YOUR LIST.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Roster" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Profiles" })).not.toBeSelected();
    expect(screen.getByRole("button", { name: "Insights" })).toBeOnTheScreen();
    expect(screen.getByText("Showing 2 of 2 · tap a card for the record")).toBeOnTheScreen();
    expect(screen.getByText("riley@tulane.edu")).toBeOnTheScreen();
  });

  test("each card carries the resume pill and the six counts", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json(ROWS) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students" });

    // Assert
    const morgan = within(await screen.findByTestId("roster-card-3"));
    expect(morgan.getByText("On file")).toBeOnTheScreen();
    for (const label of ["Class, 2027", "Profiles, 2", "Apps, 4", "Offers, 1", "Sessions, 3", "Talks, 5"]) {
      expect(morgan.getByLabelText(label)).toBeOnTheScreen();
    }
    const riley = within(screen.getByTestId("roster-card-4"));
    expect(riley.getByText("None")).toBeOnTheScreen();
    expect(riley.getByLabelText("Class, -")).toBeOnTheScreen();
  });

  test("search narrows the cards by name or email", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json(ROWS) });
    await renderApp({ session: ADVISOR, url: "/advisor/students" });
    await screen.findByText("Morgan Thibodaux");

    // Act
    await fireEvent.changeText(screen.getByLabelText("Search name or email"), "RILEY@");

    // Assert
    expect(screen.queryByText("Morgan Thibodaux")).toBeNull();
    expect(screen.getByText("Riley Boudreaux")).toBeOnTheScreen();
    expect(screen.getByText("Showing 1 of 2 · tap a card for the record")).toBeOnTheScreen();
  });

  test("Start huddle on a card starts one with that student and stays on the roster", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /advisor/reports/students": json(ROWS),
      "GET /me/huddle": json(null, 204),
      "POST /advisor/huddles": json(STARTED, 201),
    });
    await renderApp({ session: ADVISOR, url: "/advisor/students" });
    const card = within(await screen.findByTestId("roster-card-3"));

    // Act
    await fireEvent.press(card.getByRole("button", { name: "Start huddle" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/advisor/huddles")).toEqual([{ userId: 3 }]);
    expect(screen).toHavePathname("/advisor/students");
  });

  test("the roster has no student accounts yet", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json([]) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students" });

    // Assert
    expect(await screen.findByText("No student accounts yet.")).toBeOnTheScreen();
    expect(screen.getByText("0 ON YOUR LIST.")).toBeOnTheScreen();
  });

  test("choosing a student opens their full record", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json(ROWS), "GET /advisor/students/3": json(DETAIL) });
    await renderApp({ session: ADVISOR, url: "/advisor/students" });
    const row = await screen.findByRole("button", { name: "Open Morgan Thibodaux" });

    // Act
    await fireEvent.press(row);

    // Assert
    expect(await screen.findByText("Finance: Investment Banking")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/student");
    expect(screen.getByText("morgan@tulane.edu · Junior")).toBeOnTheScreen();
    expect(screen.getByText("Goldman Sachs · Analyst")).toBeOnTheScreen();
    expect(screen.getByText("Interview")).toBeOnTheScreen();
    expect(screen.getByText("Finance and CS junior")).toBeOnTheScreen();
    expect(screen.getByText("Jules Landry")).toBeOnTheScreen();
    expect(screen.getByText("First session")).toBeOnTheScreen();
  });

  test("a tap anywhere on the card opens the record too", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json(ROWS), "GET /advisor/students/3": json(DETAIL) });
    await renderApp({ session: ADVISOR, url: "/advisor/students" });
    const card = within(await screen.findByTestId("roster-card-3"));

    // Act
    await fireEvent.press(card.getByLabelText("Apps, 4"));

    // Assert
    expect(await screen.findByText("Finance: Investment Banking")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/student");
  });

  test("a student's alumni conversations show each alum as an icon labelled with their name", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json(ROWS), "GET /advisor/students/3": json(DETAIL) });
    await renderApp({ session: ADVISOR, url: "/advisor/students" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Open Morgan Thibodaux" }));

    // Assert
    expect(await screen.findByLabelText("Jules Landry")).toHaveProp("accessibilityRole", "image");
  });

  test("a student with nothing yet shows the empty lines", async () => {
    // Arrange
    const bare = { ...DETAIL, submissions: [], applications: [], resume: null, conversations: [], appointments: [] };
    mockApi({ "GET /advisor/students/3": json(bare) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/student?id=3" });

    // Assert
    expect(await screen.findByText("No profiles submitted yet.")).toBeOnTheScreen();
    expect(screen.getByText("No applications tracked yet.")).toBeOnTheScreen();
    expect(screen.getByText("No resume on file.")).toBeOnTheScreen();
    expect(screen.getByText("No alumni conversations yet.")).toBeOnTheScreen();
    expect(screen.getByText("No appointments booked.")).toBeOnTheScreen();
  });
});

describe("advisor students: the views", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("Profiles shows every academic profile with the advisor's Delete", async () => {
    // Arrange
    mockApi({ "GET /submissions": json([PROFILE]) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students?tab=profiles" });

    // Assert
    expect(await screen.findByText("Finance + CS: Investment Banking")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "PROFILES." })).toBeOnTheScreen();
    expect(screen.getByText("EVERY ACADEMIC PROFILE, NEWEST FIRST.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Profiles" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Delete profile 7" })).toBeOnTheScreen();
    expect(screen.queryByLabelText("Search name or email")).toBeNull();
  });

  test("pressing Profiles switches the view and writes it to the URL", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json(ROWS), "GET /submissions": json([PROFILE]) });
    await renderApp({ session: ADVISOR, url: "/advisor/students" });
    await screen.findByText("Morgan Thibodaux");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Profiles" }));

    // Assert
    expect(await screen.findByText("Finance + CS: Investment Banking")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor/students");
    expect(screen).toHaveSearchParams({ tab: "profiles" });
  });

  test("an unknown tab shows the Roster", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json(ROWS) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students?tab=nonsense" });

    // Assert
    expect(await screen.findByText("Morgan Thibodaux")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Roster" })).toBeSelected();
  });

  test("Insights opens the trends page until it has a view of its own", async () => {
    // Arrange
    mockApi({
      "GET /advisor/reports/students": json(ROWS),
      "GET /advisor/insights/hiring": json({ totalApplications: 0, totalAlumni: 0, studentApplications: [], alumniEmployers: [], alumniCities: [] }),
    });
    await renderApp({ session: ADVISOR, url: "/advisor/students" });
    await screen.findByText("Morgan Thibodaux");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Insights" }));

    // Assert
    expect(screen).toHavePathname("/advisor-records/trends");
  });
});
