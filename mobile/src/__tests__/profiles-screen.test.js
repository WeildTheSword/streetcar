import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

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
    await renderApp({ session: STUDENT, url: "/student/profiles" });

    // Assert
    expect(await screen.findByText("Profile #7")).toBeOnTheScreen();
    expect(screen.getByText("My profiles")).toBeOnTheScreen();
    expect(screen.getByText("Investment Banking")).toBeOnTheScreen();
    expect(screen.getByText("Finance + CS")).toBeOnTheScreen();
    expect(screen.getByText("3.50")).toBeOnTheScreen();
    expect(screen.getByText("CMPS 1500, FINE 3010")).toBeOnTheScreen();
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
    await renderApp({ session: STUDENT, url: "/student/profiles" });
    await screen.findByText("Profile #7");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "New profile" }));

    // Assert
    expect(await screen.findByRole("button", { name: "Create profile" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/profile/new");
  });

  test("tapping a submission opens it for editing", async () => {
    // Arrange
    await renderApp({ session: STUDENT, url: "/student/profiles" });

    // Act
    await fireEvent.press(await screen.findByText("Profile #7"));

    // Assert
    expect(await screen.findByRole("button", { name: "Save changes" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/profile/7");
  });
});
