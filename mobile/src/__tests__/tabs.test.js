import { StyleSheet } from "react-native";
import { screen, within } from "@testing-library/react-native";
import { chatApi } from "../lib/chatApi";
import { ADVISOR, ALUMNI, STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const STUDENT_ROUTES = { "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }) };
const CONSOLE = {
  advisor: { studentCount: 3, appointmentCount: 4 },
  nextAppointment: { time: "2:00 PM" },
  nextStudent: { name: "Morgan Thibodaux", targetRole: "Analyst", concerns: [], firms: [], conversations: [], strategies: [] },
  schedule: [],
  updates: [],
  alumniRadar: [],
};
const ADVISOR_ROUTES = { "GET /advisors/bill/dashboard": json(CONSOLE) };
const ALUM_ACCOUNT = {
  name: "Rachel Stone",
  role: "ALUMNI",
  email: "rachel@tulane.edu",
  appointments: [],
  conversations: [],
  alumni: { school: "Tulane", gradYear: 2019, currentRole: "Analyst", city: "New York" },
};
const ALUM_ROUTES = { "GET /me/character": json(null, 204), "GET /account": json(ALUM_ACCOUNT) };
const EMPTY_INBOX = "No messages yet. Choose New message to start one.";

/* the tab bar's labels, in the order they are drawn */
const labels = async () => (await screen.findAllByTestId("tab-label")).map((label) => label.props.children);
const unreadChat = (unreadCount) => ({
  id: 1,
  other: { userId: 2, name: "Sarah Kim", role: "STUDENT", subtitle: "Junior", character: null },
  lastMessage: null,
  unreadCount,
  updatedAt: "2026-12-07T09:00:00Z",
});

afterEach(async () => {
  await backToRealTimers();
});

describe("the student's tabs", () => {
  test("are My Path, Courses, Messages, Resume and Applications, in that order, with schedule, profiles and account left out", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await labels()).toEqual(["My Path", "Courses", "Messages", "Resume", "Applications"]);
  });

  test("every label shows its whole title at the same 10 pt, none shrunk on its own (S15)", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const all = await screen.findAllByTestId("tab-label");

    // Assert
    expect(all[4].props.children).toBe("Applications");
    for (const label of all) {
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.adjustsFontSizeToFit).toBeFalsy();
      expect(label.props.ellipsizeMode).toBeUndefined();
      expect(StyleSheet.flatten(label.props.style)).toEqual(expect.objectContaining({ fontSize: 10, fontWeight: "600" }));
    }
  });

  test("hidden pages take no room in the bar, so the five tabs share its whole width (S15)", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    let row = (await screen.findAllByTestId("tab-label"))[0];
    while (row && !(Array.isArray(row.children) && row.children.length >= 8)) row = row.parent;
    const items = row.children.filter((item) => typeof item !== "string");
    const shown = items.filter((item) => StyleSheet.flatten(item.props.style)?.display !== "none");

    // Assert
    expect(items.length).toBe(8);
    expect(shown).toHaveLength(5);
  });

  test("the bar keeps 12 pt clear at both screen edges", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    let node = (await screen.findAllByTestId("tab-label"))[0];
    const paddings = [];
    while (node) {
      paddings.push(StyleSheet.flatten(node.props.style)?.paddingHorizontal);
      node = node.parent;
    }

    // Assert
    expect(paddings).toContain(12);
  });

  test("the Resume tab shows the resume page inside the tabs", async () => {
    // Arrange
    mockApi({
      "GET /me/resume/structured": json(null, 204),
      "GET /me/resume": json({ headline: "Junior at Tulane", summary: "", experience: "", skills: "", updatedAt: null }),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/resume" });

    // Assert
    expect(await screen.findByDisplayValue("Junior at Tulane")).toBeOnTheScreen();
    expect(await labels()).toContain("Resume");
    expect(screen).toHavePathname("/student/resume");
  });

  test("the Applications tab shows the applications page inside the tabs", async () => {
    // Arrange
    const row = { id: 1, company: "Goldman Sachs", roleTitle: "IB Summer Analyst", status: "interview", appliedOn: "2026-10-03", notes: null, updatedAt: null };
    mockApi({ "GET /me/applications": json([row]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/applications" });

    // Assert
    expect(await screen.findByText("Goldman Sachs")).toBeOnTheScreen();
    expect(await labels()).toContain("Applications");
    expect(screen).toHavePathname("/student/applications");
  });

  test.each([
    [3, "3"],
    [120, "99+"],
  ])("with %i unread replies, Messages wears a badge reading %s", async (unread, badge) => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    jest.spyOn(chatApi, "conversations").mockResolvedValue([unreadChat(unread)]);

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await screen.findByText(badge)).toBeOnTheScreen();
  });
});

describe("the advisor's tabs", () => {
  test("are Today, Students and Messages, with appointments, profiles and account left out", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await labels()).toEqual(["Today", "Students", "Messages"]);
  });
});

describe("the alum's tabs", () => {
  test("are Messages, where the alum lands, then Me", async () => {
    // Arrange
    mockApi(ALUM_ROUTES);

    // Act
    await renderApp({ session: ALUMNI, url: "/" });

    // Assert
    expect(await labels()).toEqual(["Messages", "Me"]);
    expect(await screen.findByText(EMPTY_INBOX)).toBeOnTheScreen();
    expect(screen).toHavePathname("/alumni");
  });

  test("the Me icon is the alum's initials while they have no character", async () => {
    // Arrange
    mockApi(ALUM_ROUTES);

    // Act
    await renderApp({ session: ALUMNI, url: "/alumni" });

    // Assert
    /* the bar draws each icon twice, focused and not, and crossfades them */
    const icons = await screen.findAllByTestId("tab-portrait", { includeHiddenElements: true });
    expect(icons.every((icon) => within(icon).queryByText("ML", { includeHiddenElements: true }))).toBe(true);
    expect(screen.queryAllByTestId("tab-portrait-figure", { includeHiddenElements: true })).toHaveLength(0);
  });

  test("the Me icon is the alum's own character, cut to the face", async () => {
    // Arrange
    mockApi({ ...ALUM_ROUTES, "GET /me/character": json({ peepId: 20, skin: "#e3b394", clothes: "#bfddf3" }) });

    // Act
    await renderApp({ session: ALUMNI, url: "/alumni" });

    // Assert
    const icons = await screen.findAllByTestId("tab-portrait", { includeHiddenElements: true });
    expect(await screen.findAllByTestId("tab-portrait-figure", { includeHiddenElements: true })).toHaveLength(icons.length);
  });

  test("Messages wears the unread badge on the alum's landing tab", async () => {
    // Arrange
    mockApi(ALUM_ROUTES);
    jest.spyOn(chatApi, "conversations").mockResolvedValue([unreadChat(3)]);

    // Act
    await renderApp({ session: ALUMNI, url: "/alumni" });

    // Assert
    expect(await screen.findByText("3")).toBeOnTheScreen();
  });

  test("/alumni/messages goes to the Messages landing at /alumni", async () => {
    // Arrange
    mockApi(ALUM_ROUTES);

    // Act
    await renderApp({ session: ALUMNI, url: "/alumni/messages" });

    // Assert
    expect(await screen.findByText(EMPTY_INBOX)).toBeOnTheScreen();
    expect(screen).toHavePathname("/alumni");
  });

  test("/alumni/me shows the alum's account", async () => {
    // Arrange
    mockApi(ALUM_ROUTES);

    // Act
    await renderApp({ session: ALUMNI, url: "/alumni/me" });

    // Assert
    expect(await screen.findByText("rachel@tulane.edu")).toBeOnTheScreen();
    expect(screen).toHavePathname("/alumni/me");
  });
});
