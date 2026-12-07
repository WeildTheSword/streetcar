import { Share } from "react-native";
import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { todayIsoDate } from "../components/advisor/format";
import { TAB_ICONS } from "../components/icons";

describe("advisor insight and record pages", () => {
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
    await fireEvent.press(await screen.findByRole("link", { name: "Hiring trends" }));
    expect(await screen.findByText("No student has tracked an application yet.")).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));

    // Assert
    expect(screen).toHavePathname("/advisor");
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

  test("reports lists a row per student with their activity", async () => {
    // Arrange
    mockApi({
      "GET /advisor/reports/students": json([
        { id: 3, name: "Morgan Thibodaux", email: "m@tulane.edu", classYear: "Junior", submissions: 2, applications: 4, offers: 1, appointments: 1, conversations: 3, resume: true },
        { id: 4, name: "Riley Boudreaux", email: "r@tulane.edu", classYear: null, submissions: 0, applications: 0, offers: 0, appointments: 0, conversations: 0, resume: false },
      ]),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/reports" });

    // Assert
    expect(await screen.findByText("2 submissions · 4 applications · 1 offer · 1 appointment · 3 conversations")).toBeOnTheScreen();
    expect(screen.getByText("Resume on file")).toBeOnTheScreen();
    expect(screen.getByText("No resume")).toBeOnTheScreen();
    expect(screen.getByText("2 accounts")).toBeOnTheScreen();
  });

  test("Export shares the report as the website's CSV, quoting what needs it", async () => {
    // Arrange
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction });
    mockApi({
      "GET /advisor/reports/students": json([
        { id: 3, name: "Thibodaux, Morgan", email: "m@tulane.edu", classYear: "Junior", submissions: 2, applications: 4, offers: 1, appointments: 1, conversations: 3, resume: true },
        { id: 4, name: 'Riley "Ri" Boudreaux', email: "r@tulane.edu", classYear: null, submissions: 0, applications: 0, offers: 0, appointments: 0, conversations: 0, resume: false },
      ]),
    });
    await renderApp({ session: ADVISOR, url: "/advisor-records/reports" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Export" }));

    // Assert
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({
      message:
        "Name,Email,Class year,Submissions,Applications,Offers,Appointments,Conversations,Resume\r\n" +
        '"Thibodaux, Morgan",m@tulane.edu,Junior,2,4,1,1,3,Yes\r\n' +
        '"Riley ""Ri"" Boudreaux",r@tulane.edu,,0,0,0,0,0,No\r\n',
      title: `streetcar-students-${todayIsoDate()}.csv`,
    });
  });

  test("Export is offered but disabled while there are no students", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json([]) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/reports" });

    // Assert
    expect(await screen.findByRole("button", { name: "Export" })).toBeDisabled();
    expect(screen.getByText("No student accounts yet.")).toBeOnTheScreen();
  });

  test("the alumni directory shows each alum's email beside their school", async () => {
    // Arrange
    mockApi({
      "GET /advisor/alumni": json([
        { id: 1, name: "Jules Landry", initials: "JL", gradYear: 2019, school: "Freeman", email: "jules@alumni.tulane.edu", currentRole: "VP, Goldman", city: "New York", studentCount: 2 },
      ]),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/alumni" });

    // Assert
    expect(await screen.findByText("Freeman · jules@alumni.tulane.edu")).toBeOnTheScreen();
  });

  test("the alumni directory draws each alum as an icon labelled with their name", async () => {
    // Arrange
    mockApi({
      "GET /advisor/alumni": json([
        { id: 1, name: "Jules Landry", initials: "JL", gradYear: 2019, school: "Freeman", currentRole: "VP, Goldman", city: "New York", studentCount: 2, character: { peepId: 20, skin: "#e3b394", clothes: "#bfddf3" } },
      ]),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/alumni" });

    // Assert
    expect(await screen.findByLabelText("Jules Landry")).toHaveProp("accessibilityRole", "image");
    expect(screen.getByTestId("alumni-icon-figure-skin")).toBeOnTheScreen();
    expect(screen.getByTestId("alumni-icon-figure-clothes")).toBeOnTheScreen();
  });

  test("the alumni directory filters as you type", async () => {
    // Arrange
    mockApi({
      "GET /advisor/alumni": json([
        { id: 1, name: "Jules Landry", initials: "JL", gradYear: 2019, school: "Freeman", currentRole: "VP, Goldman", city: "New York", studentCount: 2 },
        { id: 2, name: "Ada Fontenot", initials: "AF", gradYear: 2021, school: "Engineering", currentRole: "Engineer", city: "Austin", studentCount: 0 },
      ]),
    });
    await renderApp({ session: ADVISOR, url: "/advisor-records/alumni" });
    expect(await screen.findByText("Jules Landry '19")).toBeOnTheScreen();

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Search name, school, role or city"), "austin");

    // Assert
    expect(screen.queryByText("Jules Landry '19")).toBeNull();
    expect(screen.getByText("Ada Fontenot '21")).toBeOnTheScreen();
    expect(screen.getByText("1 of 2")).toBeOnTheScreen();
  });

  test("the logs filter keeps one kind of event", async () => {
    // Arrange
    const at = new Date().toISOString();
    mockApi({
      "GET /advisor/logs": json([
        { type: "signup", actor: "Riley Boudreaux", detail: "Joined as a student", at },
        { type: "resume", actor: "Morgan Thibodaux", detail: "Saved a resume", at },
      ]),
    });
    await renderApp({ session: ADVISOR, url: "/advisor-records/logs" });
    expect(await screen.findByText("Joined as a student")).toBeOnTheScreen();
    expect(screen.getAllByText(/just now/).length).toBe(2);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Show Resume" }));

    // Assert
    expect(screen.queryByText("Joined as a student")).toBeNull();
    expect(screen.getByText("Saved a resume")).toBeOnTheScreen();
    expect(screen.getByText("1 of 2 events")).toBeOnTheScreen();
  });

  test("the students tab has an animated icon", () => {
    // Arrange and Act
    const icon = TAB_ICONS["people-outline".replace(/-outline$/, "")];

    // Assert
    expect(icon).toBeDefined();
  });
});
