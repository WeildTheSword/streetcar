import { Alert } from "react-native";
import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, STUDENT, json, mockApi, renderApp, savedSession } from "../testing/renderApp";

const ACCOUNT = {
  name: "Morgan Lee",
  role: "STUDENT",
  email: "morgan@tulane.edu",
  classYear: 2027,
  submissionCount: 2,
  appointments: [{ id: 1, withName: "Bill Hudlow", startsAt: "2026-12-10T15:00:00Z", tags: ["Resume"] }],
  conversations: [{ id: 7, withName: "Dana Cole", statusLabel: "Replied", snippet: "Happy to talk." }],
};
const STUDENT_ROUTES = { "GET /students/morgan": json({ targetRole: "Banker" }), "GET /account": json(ACCOUNT) };

describe("the account screen", () => {
  test("shows what is on file: email, class year, appointments and conversations", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/student/account" });

    // Assert
    expect(await screen.findByText("morgan@tulane.edu")).toBeOnTheScreen();
    expect(screen.getByText("2027")).toBeOnTheScreen();
    expect(screen.getByText("Bill Hudlow")).toBeOnTheScreen();
    expect(screen.getByText("Happy to talk.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retake fingerprint" })).toBeOnTheScreen();
  });

  test("an advisor has no fingerprint to retake", async () => {
    // Arrange
    mockApi({ "GET /account": json({ ...ACCOUNT, role: "ADVISOR" }), "GET /advisors/bill/dashboard": json({}) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/account" });

    // Assert
    expect(await screen.findByText("morgan@tulane.edu")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Retake fingerprint" })).not.toBeOnTheScreen();
  });

  test("Retake fingerprint opens the onboarding", async () => {
    // Arrange
    mockApi({ ...STUDENT_ROUTES });
    await renderApp({ session: STUDENT, url: "/student/account" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Retake fingerprint" }));

    // Assert
    expect(await screen.findByRole("header", { name: "Load your student profile" })).toBeOnTheScreen();
  });

  test("Restart demo, once confirmed, resets the server and signs out", async () => {
    // Arrange
    const reset = jest.fn(() => json(null, 204));
    mockApi({ ...STUDENT_ROUTES, "POST /auth/reset": reset });
    jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) =>
      buttons.find((button) => button.text === "Restart demo").onPress(),
    );
    await renderApp({ session: STUDENT, url: "/student/account" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Restart demo" }));

    // Assert
    expect(await screen.findByRole("button", { name: "Get started" })).toBeOnTheScreen();
    expect(reset).toHaveBeenCalled();
    expect(await savedSession()).toBeNull();
  });
});
