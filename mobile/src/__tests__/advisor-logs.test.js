import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

describe("advisor logs", () => {
  afterEach(async () => {
    await backToRealTimers();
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
});
