import { fireEvent, screen } from "@testing-library/react-native";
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
    expect(await screen.findByText(/Loading/)).toBeOnTheScreen();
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
    expect(await screen.findByText("No resume on file.")).toBeOnTheScreen();
  });

  test("the advisor's student record has no link without one, and keeps Message", async () => {
    // Arrange
    mockApi({ "GET /advisor/students/3": json({ ...DETAIL, hasResume: false }) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/student?id=3" });

    // Assert
    expect(await screen.findByRole("button", { name: "Message" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "View resume" })).not.toBeOnTheScreen();
  });

  test("the advisor's student record links to it when there is a resume", async () => {
    // Arrange
    mockApi({ "GET /advisor/students/3": json(DETAIL), "GET /resumes/3": json(READ) });
    await renderApp({ session: ADVISOR, url: "/advisor-records/student?id=3" });

    // Act
    fireEvent.press(await screen.findByRole("button", { name: "View resume" }));

    // Assert
    expect(await screen.findByText("Freeman Finance")).toBeOnTheScreen();
  });

});
