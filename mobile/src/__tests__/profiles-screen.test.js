import { renderRouter } from "expo-router/testing-library";
import { fireEvent, screen } from "@testing-library/react-native";
import { ProfilesScreen } from "../screens/ProfilesScreen";
import * as session from "../lib/session";
import { ADVISOR, STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const MINE = {
  id: 7,
  gpa: 3.5,
  completedCourses: "CMPS 1500, FINE 3010",
  major: "Finance + CS",
  careerGoal: "Investment Banking",
};

describe("ProfilesScreen as a student", () => {
  beforeEach(() => {
    mockApi({ "GET /submissions": json([MINE]), "GET /submissions/7": json(MINE) });
  });

  test("lists the student's own submissions with no Delete", async () => {
    // Arrange and Act
    await renderApp({ session: STUDENT, url: "/account?view=academic" });

    // Assert
    expect(await screen.findByText("Finance + CS: Investment Banking")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "ACADEMIC PROFILE." })).toBeOnTheScreen();
    expect(screen.getByText("GPA 3.50 · 2 completed courses")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Edit profile 7" })).toBeOnTheScreen();
    expect(screen.queryByText("Delete")).not.toBeOnTheScreen();
  });

  // Shows the check above can fail: the same list does offer Delete to an advisor.
  test("an advisor is offered Delete on the same list", async () => {
    // Arrange and Act
    await renderApp({ session: ADVISOR, url: "/advisor/profiles" });

    // Assert
    expect(await screen.findByRole("button", { name: "Delete profile 7" })).toBeOnTheScreen();
  });

  test("New profile opens a blank form", async () => {
    // Arrange
    await renderApp({ session: STUDENT, url: "/account?view=academic" });
    await screen.findByText("Finance + CS: Investment Banking");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "New profile" }));

    // Assert
    expect(await screen.findByRole("button", { name: "Save profile" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/profile/new");
  });

  test("Edit opens the profile for editing", async () => {
    // Arrange
    await renderApp({ session: STUDENT, url: "/account?view=academic" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Edit profile 7" }));

    // Assert
    expect(await screen.findByRole("button", { name: "Save changes" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/profile/7");
  });
});

describe("ProfilesScreen delete", () => {
  const deletes = (fetch) => fetch.mock.calls.filter(([, options]) => options.method === "DELETE");

  test("an advisor's Delete asks in the app first, and Keep it deletes nothing", async () => {
    // Arrange
    const fetch = mockApi({ "GET /submissions": json([MINE]) });
    await renderApp({ session: ADVISOR, url: "/advisor/profiles" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Delete profile 7" }));
    await fireEvent.press(screen.getByRole("button", { name: "Keep it" }));

    // Assert
    expect(deletes(fetch)).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Keep it" })).toBeNull();
  });

  test("confirming Delete profile calls DELETE /submissions/7 and removes the row", async () => {
    // Arrange
    let gone = false;
    const fetch = mockApi({
      "GET /submissions": () => json(gone ? [] : [MINE]),
      "DELETE /submissions/7": () => {
        gone = true;
        return json({}, 204);
      },
    });
    await renderApp({ session: ADVISOR, url: "/advisor/profiles" });
    await fireEvent.press(await screen.findByRole("button", { name: "Delete profile 7" }));
    expect(screen.getByText("Delete this profile?")).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Delete profile" }));

    // Assert
    expect(await screen.findByText(/No profiles yet/)).toBeOnTheScreen();
    expect(deletes(fetch)).toHaveLength(1);
    expect(deletes(fetch)[0][0]).toBe("http://api.test/submissions/7");
  });
});

describe("ProfilesScreen embedded", () => {
  afterEach(() => jest.restoreAllMocks());

  test("renders its list with no scroll wrapper of its own", async () => {
    // Arrange
    mockApi({ "GET /submissions": json([MINE]) });
    jest.spyOn(session, "useSession").mockReturnValue({ session: STUDENT });

    // Act
    await renderRouter({ index: () => <ProfilesScreen embedded /> });

    // Assert
    expect(await screen.findByText("Finance + CS: Investment Banking")).toBeOnTheScreen();
    expect(JSON.stringify(screen.toJSON())).not.toContain("RCTScrollView");
  });
});

describe("ProfilesScreen submitted dates", () => {
  // 2:30 PM on Nov 17, 2026 wherever the test runs, so the shown time never shifts
  const DATED = { ...MINE, createdAt: new Date(2026, 10, 17, 14, 30).toISOString() };

  afterEach(async () => {
    await backToRealTimers();
  });

  test("a student's profile card shows when it was submitted", async () => {
    // Arrange
    mockApi({ "GET /submissions": json([DATED]) });

    // Act
    await renderApp({ session: STUDENT, url: "/account?view=academic" });

    // Assert
    expect(await screen.findByText("Submitted Tue, Nov 17, 2:30 PM")).toBeOnTheScreen();
  });

  test("an advisor's profile card shows when it was submitted", async () => {
    // Arrange
    mockApi({ "GET /submissions": json([DATED]) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/profiles" });

    // Assert
    expect(await screen.findByText("Submitted Tue, Nov 17, 2:30 PM")).toBeOnTheScreen();
  });

  // Shows the checks above can fail: a profile with no date shows no "Submitted" line.
  test("a profile with no submitted date shows no date line", async () => {
    // Arrange
    mockApi({ "GET /submissions": json([MINE]) });

    // Act
    await renderApp({ session: STUDENT, url: "/account?view=academic" });

    // Assert
    expect(await screen.findByText("Finance + CS: Investment Banking")).toBeOnTheScreen();
    expect(screen.queryByText(/^Submitted/)).toBeNull();
  });
});
