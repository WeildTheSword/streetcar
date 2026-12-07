import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const LIST = [
  { id: 3, name: "Morgan Thibodaux", email: "morgan@tulane.edu", submissionCount: 2 },
  { id: 4, name: "Riley Boudreaux", email: "riley@tulane.edu", submissionCount: 0 },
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

describe("advisor students", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("lists every student account with their profile count", async () => {
    // Arrange
    mockApi({ "GET /advisor/students": json(LIST) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students" });

    // Assert
    expect(await screen.findByText("Morgan Thibodaux")).toBeOnTheScreen();
    expect(screen.getByText("riley@tulane.edu")).toBeOnTheScreen();
    expect(screen.getByText("2 profiles")).toBeOnTheScreen();
    expect(screen.getByText("2 accounts")).toBeOnTheScreen();
  });

  test("choosing a student opens their full record", async () => {
    // Arrange
    mockApi({ "GET /advisor/students": json(LIST), "GET /advisor/students/3": json(DETAIL) });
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

  test("a student's alumni conversations show each alum as an icon labelled with their name", async () => {
    // Arrange
    mockApi({ "GET /advisor/students": json(LIST), "GET /advisor/students/3": json(DETAIL) });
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
