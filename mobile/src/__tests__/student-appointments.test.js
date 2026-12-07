import { fireEvent, screen } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const at = (days) => new Date(Date.now() + days * 86_400_000).toISOString();

describe("student appointments page", () => {
  test("splits the sessions into upcoming and past", async () => {
    // Arrange
    mockApi({
      "GET /me/appointments": json([
        { id: 1, withName: "Bill Hudlow", startsAt: at(3), tags: ["Interview Thursday"] },
        { id: 2, withName: "Dana Roux", startsAt: at(-5), tags: [] },
      ]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/appointments" });

    // Assert
    expect(await screen.findByText("Bill Hudlow")).toBeOnTheScreen();
    expect(screen.getByText("Interview Thursday")).toBeOnTheScreen();
    expect(screen.getByText("Upcoming · 1 booked")).toBeOnTheScreen();
    expect(screen.getByText("Past · 1 sessions")).toBeOnTheScreen();
    expect(screen.getByText("Dana Roux")).toBeOnTheScreen();
  });

  test("says so when nothing is booked, and Try again recovers from a failed load", async () => {
    // Arrange
    let up = false;
    mockApi({
      "GET /me/appointments": () => {
        if (!up) throw new TypeError("Network request failed");
        return json([]);
      },
    });
    await renderApp({ session: STUDENT, url: "/student-records/appointments" });
    const retry = await screen.findByRole("button", { name: "Try again" });
    up = true;

    // Act
    await fireEvent.press(retry);

    // Assert
    expect(await screen.findByText("No past sessions yet.")).toBeOnTheScreen();
    expect(screen.getByText("Nothing booked. Your advisor schedules sessions from their console.")).toBeOnTheScreen();
  });
});
