import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { chatApi } from "../lib/chatApi";
import { ADVISOR, ALUMNI, STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const READ = {
  header: { name: "Alex Park", contactLine: "alex@tulane.edu" },
  sections: [
    {
      title: "Experience",
      entries: [
        {
          mark: "FF",
          heading: "Freeman Finance",
          role: "Analyst Intern",
          place: "New Orleans, LA",
          dates: "Jun 2026 - Aug 2026",
          bullets: [{ lead: "Built a model", rest: " that cut review time." }],
        },
      ],
    },
  ],
  fileName: "resume.pdf",
  updatedAt: "2026-12-07T15:00:00Z",
};
const DETAIL = {
  id: 3,
  name: "Alex Park",
  email: "alex@tulane.edu",
  classYear: "Junior",
  submissions: [],
  applications: [],
  resume: null,
  conversations: [],
  appointments: [],
  hasResume: true,
};

describe("the resume viewer", () => {
  test("an advisor opens a student's resume", async () => {
    // Arrange
    mockApi({ "GET /resumes/3": json(READ) });

    // Act
    await renderApp({ session: ADVISOR, url: "/resumes/3" });

    // Assert
    expect(await screen.findByText("Alex Park")).toBeOnTheScreen();
    expect(screen.getByText("Freeman Finance")).toBeOnTheScreen();
  });

  test("an alum and the student themself can open it too", async () => {
    // Arrange
    mockApi({ "GET /resumes/3": json(READ) });

    // Act
    await renderApp({ session: ALUMNI, url: "/resumes/3" });

    // Assert
    expect(await screen.findByText("Freeman Finance")).toBeOnTheScreen();
  });

  test("a student can open their own", async () => {
    // Arrange
    mockApi({ "GET /resumes/3": json(READ) });

    // Act
    await renderApp({ session: STUDENT, url: "/resumes/3" });

    // Assert
    expect(await screen.findByText("Freeman Finance")).toBeOnTheScreen();
  });

  test("says so while it loads", async () => {
    // Arrange
    mockApi({ "GET /resumes/3": () => new Promise(() => {}) });

    // Act
    await renderApp({ session: ADVISOR, url: "/resumes/3" });

    // Assert
    expect(await screen.findByText("Loading the resume…")).toBeOnTheScreen();
    expect(screen.getByText("Loading")).toBeOnTheScreen();
  });

  test("an alum, from a conversation, gets the read-only view, Message with the first name, and Back to the thread", async () => {
    // Arrange
    mockApi({ "GET /resumes/3": json(READ) });

    // Act
    await renderApp({ session: ALUMNI, url: "/resumes/3?from=7" });

    // Assert
    expect(await screen.findByRole("header", { name: "RESUME." })).toBeOnTheScreen();
    expect(screen.getByText("READ FROM THE PDF ALEX UPLOADED.")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Alex Park" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Experience" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Message Alex" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back to Thread" })).toBeOnTheScreen();
  });

  test("Message opens the conversation with the student and goes to it", async () => {
    // Arrange
    mockApi({ "GET /resumes/3": json(READ) });
    const open = jest.spyOn(chatApi, "open").mockResolvedValue({
      id: 9,
      other: { userId: 3, name: "Alex Park", role: "STUDENT", character: null },
      lastMessage: null,
      unreadCount: 0,
      updatedAt: "2026-12-07T15:07:00",
    });
    await renderApp({ session: ADVISOR, url: "/resumes/3" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Message Alex" }));

    // Assert
    expect(open).toHaveBeenCalledWith({ studentId: 3 });
    await waitFor(() => expect(screen).toHavePathname("/messages/9"));
  });

  test("an advisor's back button returns to the record", async () => {
    // Arrange
    mockApi({ "GET /resumes/3": json(READ) });

    // Act
    await renderApp({ session: ADVISOR, url: "/resumes/3" });

    // Assert
    expect(await screen.findByRole("button", { name: "Back to Record" })).toBeOnTheScreen();
  });

  test("the student sees their own with Back to Resume and no Message", async () => {
    // Arrange
    mockApi({ "GET /resumes/3": json(READ) });

    // Act
    await renderApp({ session: STUDENT, url: "/resumes/3" });

    // Assert
    expect(await screen.findByText("Freeman Finance")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back to Resume" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Message/ })).not.toBeOnTheScreen();
  });

  test("Back to Resume, with nothing to go back to, opens the Resume tab", async () => {
    // Arrange
    mockApi({
      "GET /resumes/3": json(READ),
      "GET /me/resume/structured": json(null, 204),
      "GET /me/resume": json({ headline: "", summary: "", experience: "", skills: "", updatedAt: null }),
    });
    await renderApp({ session: STUDENT, url: "/resumes/3" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Back to Resume" }));

    // Assert
    expect(await screen.findByText("ONE RESUME, READ FROM YOUR PDF.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/student/resume");
  });

  test("a failed load says Could not load and Try again loads it again", async () => {
    // Arrange
    let calls = 0;
    mockApi({
      "GET /resumes/3": () => {
        calls += 1;
        return calls === 1 ? json({ message: "Unable to load that resume. Please try again." }, 500) : json(READ);
      },
    });
    await renderApp({ session: ALUMNI, url: "/resumes/3" });
    expect(await screen.findByText("Could not load")).toBeOnTheScreen();
    expect(screen.getByText("Unable to load that resume. Please try again.")).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findByText("Freeman Finance")).toBeOnTheScreen();
  });

  test("a refusal reads as a missing permission", async () => {
    // Arrange
    mockApi({ "GET /resumes/3": json({ message: "You do not have permission to do that." }, 403) });

    // Act
    await renderApp({ session: ALUMNI, url: "/resumes/3" });

    // Assert
    expect(await screen.findByText("You do not have permission to view that resume.")).toBeOnTheScreen();
  });

  test("a student with no resume shows the none state", async () => {
    // Arrange
    mockApi({ "GET /resumes/3": json(null, 204) });

    // Act
    await renderApp({ session: ADVISOR, url: "/resumes/3" });

    // Assert
    expect(await screen.findByText("No resume on file for this student.")).toBeOnTheScreen();
    expect(screen.getByText("No resume on file")).toBeOnTheScreen();
    expect(screen.getByText("READ FROM THE PDF THE STUDENT UPLOADED.")).toBeOnTheScreen();
  });

  test("the advisor's student record has no link without one, and keeps Message", async () => {
    // Arrange
    mockApi({ "GET /advisor/students/3": json({ ...DETAIL, hasResume: false }) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/student?id=3" });

    // Assert
    expect(await screen.findByRole("button", { name: "Message" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Open resume" })).not.toBeOnTheScreen();
  });

  test("the advisor's student record links to it when there is a resume", async () => {
    // Arrange
    mockApi({ "GET /advisor/students/3": json(DETAIL), "GET /resumes/3": json(READ) });
    await renderApp({ session: ADVISOR, url: "/advisor-records/student?id=3" });

    // Act
    fireEvent.press((await screen.findAllByRole("button", { name: "Open resume" }))[0]);

    // Assert
    expect(await screen.findByText("Freeman Finance")).toBeOnTheScreen();
  });

});
