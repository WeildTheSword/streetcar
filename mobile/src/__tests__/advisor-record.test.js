import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

/* The advisor's student record (A24 to A28), after the web's StudentRecord. Names are fixtures. */

/* 9:00 AM on Mon Dec 7, 2026, in the phone's local time */
const NOW = new Date(2026, 11, 7, 9, 0);
const on = (month, day, h, m) => new Date(2026, month, day, h, m).toISOString();

/** A student record as GET /advisor/students/{id} returns it. */
const MORGAN = {
  id: 3,
  name: "Morgan Thibodaux",
  email: "morgan@tulane.edu",
  classYear: "2027",
  submissions: [
    { id: 9, major: "Finance + CS", careerGoal: "Investment Banking", gpa: 3.6, completedCourses: "FINE 3010", createdAt: "2026-11-01T15:00:00Z" },
    { id: 8, major: "Finance", careerGoal: "Private Equity", gpa: 3.4, completedCourses: "ACCN 2010", createdAt: "2026-04-30T15:00:00Z" },
  ],
  applications: [
    { id: 1, company: "Goldman Sachs", roleTitle: "IB Summer Analyst", status: "interview", appliedOn: "2026-11-18", notes: "Round 2 on Jan 14" },
    { id: 2, company: "Stifel", roleTitle: "IB Summer Analyst", status: "offer", appliedOn: "2026-11-02", notes: null },
  ],
  conversations: [
    { name: "Jules Landry", time: "2d", role: "Freeman '19 · VP, Goldman", statusLabel: "Replied", snippet: "Happy to talk.", character: null },
  ],
  appointments: [
    { id: 5, startsAt: on(10, 4, 14, 0), tags: ["Resume review"], notes: "Moved the headline to the IB track.", endedAt: on(10, 4, 14, 30) },
    { id: 6, startsAt: on(11, 8, 11, 30), tags: ["Goldman Round 2 prep"], notes: null, endedAt: null },
    { id: 7, startsAt: on(10, 20, 10, 0), tags: [], notes: null, endedAt: null },
  ],
  resume: null,
  hasResume: true,
  concerns: [
    { title: "The technical screen", detail: "Froze on an LBO walk-through.", tone: "rose" },
    { title: "NYC cost of living", detail: "No family support for move-in.", tone: "amber" },
  ],
};

/** The resume read from the PDF, as GET /resumes/{id} returns it. */
const READ = {
  header: { name: "Morgan Thibodaux", contactLine: "morgan@tulane.edu" },
  sections: [
    { title: "Education", entries: [{ mark: "TU", heading: "Tulane University", role: "BSM Finance", place: "", dates: "", bullets: [] }] },
    { title: "Skills", entries: [{ mark: "SK", heading: "Financial modeling", role: "", place: "", dates: "", bullets: [] }] },
  ],
  fileName: "Morgan_Resume.pdf",
  updatedAt: "2026-11-12T15:00:00Z",
};

const BARE = { ...MORGAN, submissions: [], applications: [], conversations: [], appointments: [], hasResume: false, concerns: [] };

function routes(student = MORGAN, over = {}) {
  return {
    "GET /advisor/students/3": json(student),
    "GET /resumes/3": json(READ),
    "GET /me/huddle": json(null, 204),
    ...over,
  };
}

async function openRecord({ student = MORGAN, api = {} } = {}) {
  jest.useFakeTimers({ now: NOW });
  const fetchMock = mockApi(routes(student, api));
  await renderApp({ session: ADVISOR, url: "/advisor-records/student?id=3" });
  await screen.findByTestId("record-header");
  return fetchMock;
}

describe("the advisor's student record", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("the top has the Roster back button, the name, the milestone line and the three actions", async () => {
    // Arrange
    await openRecord();

    // Act
    const hero = screen.getByTestId("record-hero");

    // Assert
    expect(screen.getByRole("button", { name: "Back to Roster" })).toBeOnTheScreen();
    expect(within(hero).getByRole("header", { name: "MORGAN THIBODAUX." })).toBeOnTheScreen();
    expect(within(hero).getByText("INTERVIEWING AT GOLDMAN SACHS.")).toBeOnTheScreen();
    expect(within(hero).getByRole("button", { name: "Message" })).toBeOnTheScreen();
    expect(within(hero).getByRole("button", { name: "Start huddle" })).toBeOnTheScreen();
    expect(within(hero).getByRole("button", { name: "Open resume" })).toBeOnTheScreen();
  });

  test("a standing in place of a year reads as the standing, not as a class", async () => {
    // Arrange
    await openRecord({ student: { ...MORGAN, classYear: "Junior" } });

    // Act
    const header = within(screen.getByTestId("record-header"));

    // Assert
    expect(header.getByText("morgan@tulane.edu · Junior")).toBeOnTheScreen();
  });

  test("the header card has the email and class, the program, the goal and the next session", async () => {
    // Arrange
    await openRecord();

    // Act
    const header = within(screen.getByTestId("record-header"));

    // Assert
    expect(header.getByText("morgan@tulane.edu · Class of 2027")).toBeOnTheScreen();
    expect(header.getByText("Finance + CS")).toBeOnTheScreen();
    expect(header.getByText("Investment Banking")).toBeOnTheScreen();
    expect(header.getByText("Next session")).toBeOnTheScreen();
    expect(header.getByTestId("next-session-time")).toHaveTextContent(/Dec 8/);
    expect(header.getByText("Goldman Round 2 prep")).toBeOnTheScreen();
  });

  test("Back to Roster goes to the roster when the record was opened directly", async () => {
    // Arrange
    await openRecord({ api: { "GET /advisor/reports/students": json([]) } });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Back to Roster" }));

    // Assert
    expect(screen).toHavePathname("/advisor/students");
  });

  test("the ticket carries their own GPA, applications and talking to, then on their mind", async () => {
    // Arrange
    await openRecord();

    // Act
    const ticket = within(screen.getByTestId("ticket-front"));

    // Assert
    expect(screen.getByText("Ticket")).toBeOnTheScreen();
    expect(within(ticket.getByTestId("ticket-row-GPA")).getByText("3.60")).toBeOnTheScreen();
    expect(within(ticket.getByTestId("ticket-row-Applications")).getByText("2 tracked, 1 offer")).toBeOnTheScreen();
    expect(within(ticket.getByTestId("ticket-row-Talking to")).getByText("1 alum")).toBeOnTheScreen();
    expect(ticket.getByText("Class of 2027")).toBeOnTheScreen();
    const mind = within(screen.getByTestId("record-mind"));
    expect(mind.getByText("2 shared")).toBeOnTheScreen();
    expect(mind.getByText("The technical screen.")).toBeOnTheScreen();
    expect(mind.getByText("Froze on an LBO walk-through.")).toBeOnTheScreen();
  });

  test("a student with nothing yet gets the empty lines and no Open resume, and keeps Message", async () => {
    // Arrange
    await openRecord({ student: BARE });

    // Act
    const header = within(screen.getByTestId("record-header"));

    // Assert
    expect(header.getByText("None booked")).toBeOnTheScreen();
    expect(within(screen.getByTestId("ticket-row-GPA")).getByText("Not on file")).toBeOnTheScreen();
    expect(within(screen.getByTestId("ticket-row-Applications")).getByText("0 tracked, 0 offers")).toBeOnTheScreen();
    expect(within(screen.getByTestId("ticket-row-Talking to")).getByText("0 alumni")).toBeOnTheScreen();
    expect(screen.getByText("Nothing shared yet.")).toBeOnTheScreen();
    expect(screen.getByText("No profiles submitted yet.")).toBeOnTheScreen();
    expect(screen.getByText("No applications tracked yet.")).toBeOnTheScreen();
    expect(screen.getByText("No resume read from a PDF yet.")).toBeOnTheScreen();
    expect(screen.getByText("No alumni conversations yet.")).toBeOnTheScreen();
    expect(screen.getByText("No sessions yet.")).toBeOnTheScreen();
    expect(screen.getByText("NO SESSION BOOKED YET.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Open resume" })).toBeNull();
    expect(screen.getByRole("button", { name: "Message" })).toBeOnTheScreen();
  });

  test("submitted profiles list newest first, and Manage in Profiles opens the Profiles view", async () => {
    // Arrange
    await openRecord({ api: { "GET /submissions": json([]), "GET /advisor/reports/students": json([]) } });
    const profiles = within(screen.getByTestId("record-profiles"));
    expect(profiles.getByText("2 on file")).toBeOnTheScreen();
    expect(profiles.getByText("Finance + CS: Investment Banking")).toBeOnTheScreen();
    expect(profiles.getByText("GPA 3.6 · Completed FINE 3010")).toBeOnTheScreen();

    // Act
    await fireEvent.press(profiles.getByRole("link", { name: "Manage in Profiles" }));

    // Assert
    expect(screen).toHavePathname("/advisor/students");
    expect(screen).toHaveSearchParams({ tab: "profiles" });
  });

  test("applications show with their status", async () => {
    // Arrange
    await openRecord();

    // Act
    const apps = within(screen.getByTestId("record-applications"));

    // Assert
    expect(apps.getByText("2 tracked")).toBeOnTheScreen();
    expect(apps.getByText("Goldman Sachs · IB Summer Analyst")).toBeOnTheScreen();
    expect(apps.getByText("Round 2 on Jan 14")).toBeOnTheScreen();
    expect(apps.getByText("Interview")).toBeOnTheScreen();
    expect(apps.getByText("Offer")).toBeOnTheScreen();
  });

  test("the resume read from the PDF shows its file and sections, and Open resume opens it", async () => {
    // Arrange
    await openRecord();
    const resume = within(screen.getByTestId("record-resume"));
    expect(resume.getByText("Read from their PDF")).toBeOnTheScreen();
    expect(await resume.findByText("Morgan_Resume.pdf")).toBeOnTheScreen();
    expect(resume.getByText("Education")).toBeOnTheScreen();
    expect(resume.getByText("Tulane University, BSM Finance")).toBeOnTheScreen();
    expect(resume.getByText("Financial modeling")).toBeOnTheScreen();

    // Act
    await fireEvent.press(resume.getByRole("button", { name: "Open resume" }));

    // Assert
    expect(screen).toHavePathname("/resumes/3");
  });

  test("Talking to lists their alumni conversations from Messages", async () => {
    // Arrange
    await openRecord();

    // Act
    const talking = within(screen.getByTestId("record-talking"));

    // Assert
    expect(talking.getByText("1 alum · from Messages")).toBeOnTheScreen();
    expect(talking.getByLabelText("Jules Landry")).toHaveProp("accessibilityRole", "image");
    expect(talking.getByText("Replied")).toBeOnTheScreen();
    expect(talking.getByText("Happy to talk.")).toBeOnTheScreen();
  });

  test("sessions list newest first with their state, tags and notes", async () => {
    // Arrange
    await openRecord();

    // Act
    const rows = screen.getAllByTestId(/^record-session-/);

    // Assert
    expect(rows.map((row) => row.props.testID)).toEqual(["record-session-6", "record-session-7", "record-session-5"]);
    expect(within(rows[0]).getByText("Upcoming")).toBeOnTheScreen();
    expect(within(rows[0]).getByText("Goldman Round 2 prep")).toBeOnTheScreen();
    expect(within(rows[1]).getByText("Past")).toBeOnTheScreen();
    expect(within(rows[2]).getByText("Completed")).toBeOnTheScreen();
    expect(within(rows[2]).getByText("Moved the headline to the IB track.")).toBeOnTheScreen();
  });

  test("Book a session opens the sheet with this student chosen, and a booking shows on the record", async () => {
    // Arrange
    const created = { id: 20, startsAt: on(11, 14, 11, 30), tags: ["Mock screen"], notes: null, endedAt: null };
    let booked = false;
    const fetchMock = await openRecord({
      api: {
        "GET /advisor/students/3": () => json(booked ? { ...MORGAN, appointments: [...MORGAN.appointments, created] } : MORGAN),
        "POST /advisor/appointments": () => {
          booked = true;
          return json(created, 201);
        },
      },
    });
    await fireEvent.press(screen.getByRole("button", { name: "Book a session" }));
    const sheet = within(screen.getByTestId("book-session"));
    expect(sheet.getByRole("button", { name: "Student, Morgan Thibodaux" })).toBeOnTheScreen();
    await fireEvent.press(sheet.getByRole("button", { name: "Date and time, Not set" }));
    await fireEvent.press(screen.getByRole("button", { name: "Mon, Dec 14" }));
    await fireEvent.press(screen.getByRole("button", { name: "11 AM" }));
    await fireEvent.press(screen.getByRole("button", { name: "30" }));
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    await fireEvent.changeText(sheet.getByLabelText("Tags"), "Mock screen");

    // Act
    await fireEvent.press(sheet.getByRole("button", { name: "Book session" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/advisor/appointments")).toEqual([
      { studentId: 3, startsAt: new Date(2026, 11, 14, 11, 30).toISOString(), tags: "Mock screen" },
    ]);
    expect(await screen.findByTestId("record-session-20")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId("book-session")).toBeNull());
  });

  test("Start huddle starts one with this student", async () => {
    // Arrange
    const started = {
      appointmentId: 77,
      startsAt: NOW.toISOString(),
      endsAt: new Date(NOW.getTime() + 30 * 60 * 1000).toISOString(),
      you: { id: 1, name: "Bill Hudlow", initials: "BH", role: "ADVISOR", character: null, joined: true },
      with: { id: 3, name: "Morgan Thibodaux", initials: "MT", role: "STUDENT", character: null, joined: false },
    };
    const fetchMock = await openRecord({ api: { "POST /advisor/huddles": json(started, 201) } });

    // Act
    await fireEvent.press(within(screen.getByTestId("record-hero")).getByRole("button", { name: "Start huddle" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/advisor/huddles")).toEqual([{ userId: 3 }]);
  });

  test("the record's buttons are at least 44 pt tall", async () => {
    // Arrange
    await openRecord();

    // Act
    const buttons = ["Back to Roster", "Message", "Book a session"].map((name) => screen.getByRole("button", { name }));

    // Assert
    for (const button of buttons) expect(button).toHaveStyle({ minHeight: 44 });
    for (const button of screen.getAllByRole("button", { name: "Open resume" })) expect(button).toHaveStyle({ minHeight: 44 });
  });
});
