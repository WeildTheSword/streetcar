import { fireEvent, screen } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const COURSES = [
  { id: 1, code: "CMPS 1500", title: "Intro to Computer Science", description: "Programming in Python." },
  { id: 2, code: "FINE 3010", title: "Corporate Finance", description: "Valuation and capital budgeting." },
];

describe("Courses", () => {
  beforeEach(() => {
    mockApi({ "GET /courses": json(COURSES) });
  });

  test("renders every course that GET /courses returns", async () => {
    // Arrange and Act
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Assert
    expect(await screen.findByText("CMPS 1500")).toBeOnTheScreen();
    expect(screen.getByText("Intro to Computer Science")).toBeOnTheScreen();
    expect(screen.getByText("Programming in Python.")).toBeOnTheScreen();
    expect(screen.getByText("FINE 3010")).toBeOnTheScreen();
    expect(screen.getByText("Corporate Finance")).toBeOnTheScreen();
  });

  test.each([
    ["code", "fine 3010"],
    ["title", "corporate"],
    ["topic", "  Valuation  "],
  ])("searching by %s leaves only the matching course", async (_, query) => {
    // Arrange
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("CMPS 1500");

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Search by code, title or topic"), query);

    // Assert
    expect(screen.getByText("FINE 3010")).toBeOnTheScreen();
    expect(screen.queryByText("CMPS 1500")).not.toBeOnTheScreen();
  });

  test("a search nothing matches says so", async () => {
    // Arrange
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("CMPS 1500");

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Search by code, title or topic"), "astronomy");

    // Assert
    expect(screen.getByText("No courses match that search.")).toBeOnTheScreen();
  });
});
