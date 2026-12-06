import { act, fireEvent, screen } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const PORTAL = {
  id: "morgan",
  targetRole: "Investment Banking Analyst",
  matchPercent: 82,
  matchBasis: "Matched on coursework and GPA.",
  matchSource: "Freeman outcomes, 2025",
  adjacentPaths: [{ title: "Equity Research", fitPercent: 74 }],
  weeklyActions: [{ title: "Email an alum", detail: "Two sentences is enough.", done: false }],
  firms: [{ name: "Evercore", mark: "EV", subtitle: "New York", favorite: true }],
  courses: [
    {
      code: "FINE 3010",
      title: "Corporate Finance",
      why: "Core to the role.",
      instructor: "Dr. Roux",
      meeting: "MW 10:00",
      fit: "A+",
    },
  ],
};

const WAKING = "Loading. The server can take up to a minute to wake.";
const UNREACHABLE = "The server is not answering yet. It may be waking up, which can take up to a minute: try again in a moment, or check your connection.";

describe("Student portal", () => {
  test("renders the portal that GET /students/{id} returns for the signed-in student", async () => {
    // Arrange
    const fetch = mockApi({ "GET /students/morgan": json(PORTAL) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await screen.findByText("Investment Banking Analyst")).toBeOnTheScreen();
    expect(screen.getByText("Welcome back, Morgan.")).toBeOnTheScreen();
    expect(screen.getByText("82%")).toBeOnTheScreen();
    expect(screen.getByText("Equity Research")).toBeOnTheScreen();
    expect(screen.getByText("Email an alum")).toBeOnTheScreen();
    expect(screen.getByText("Evercore")).toBeOnTheScreen();
    expect(screen.getByText("FINE 3010 · Corporate Finance")).toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/students/morgan",
      expect.objectContaining({ headers: { Authorization: "Bearer student-token" } }),
    );
  });

  test("a slow first load shows the waking message until the data arrives", async () => {
    // Arrange
    let answer;
    const slow = new Promise((resolve) => {
      answer = resolve;
    });
    mockApi({ "GET /students/morgan": () => slow });
    await renderApp({ session: STUDENT, url: "/student" });
    expect(await screen.findByText(WAKING)).toBeOnTheScreen();

    // Act
    await act(async () => answer(json(PORTAL)));

    // Assert
    expect(await screen.findByText("Investment Banking Analyst")).toBeOnTheScreen();
    expect(screen.queryByText(WAKING)).not.toBeOnTheScreen();
  });

  test("a failed load shows the error, and Try again loads the portal", async () => {
    // Arrange
    let reachable = false;
    mockApi({
      "GET /students/morgan": () => {
        if (!reachable) throw new TypeError("Network request failed");
        return json(PORTAL);
      },
    });
    await renderApp({ session: STUDENT, url: "/student" });
    expect(await screen.findByText(UNREACHABLE)).toBeOnTheScreen();
    reachable = true;

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findByText("Investment Banking Analyst")).toBeOnTheScreen();
    expect(screen.queryByText(UNREACHABLE)).not.toBeOnTheScreen();
  });
});
