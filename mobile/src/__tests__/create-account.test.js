import { fireEvent, screen } from "@testing-library/react-native";
import { json, mockApi, renderApp, savedSession } from "../testing/renderApp";

const NEW_STUDENT = {
  token: "new-token",
  role: "STUDENT",
  profileId: "morgan",
  displayName: "Sam Rivers",
  initials: "SR",
  subtitle: "Student",
  onboarded: false,
};

/** Step one: name and email, then Continue. */
async function fillDetails() {
  await fireEvent.changeText(screen.getByPlaceholderText("Your full name"), "Sam Rivers");
  await fireEvent.changeText(screen.getByPlaceholderText("you@tulane.edu"), "sam@tulane.edu");
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
}

/** Both steps of the sign-up form. The password is a placeholder for the test only. */
async function fill({ confirm = "pw-test" } = {}) {
  await fillDetails();
  await fireEvent.changeText(await screen.findByPlaceholderText("Password"), "pw-test");
  await fireEvent.changeText(screen.getByPlaceholderText("Confirm password"), confirm);
}

describe("making an account with email", () => {
  test("asks for the name and email first, with Continue waiting until both are filled in", async () => {
    // Arrange
    await renderApp({ url: "/create-account" });
    await screen.findByRole("header", { name: "Create your account" });

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Your full name"), "Sam Rivers");

    // Assert
    expect(screen.getByPlaceholderText("you@tulane.edu")).toBeOnTheScreen();
    expect(screen.queryByPlaceholderText("Password")).toBeNull();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  });

  test("Continue, once both are filled in, shows the password fields and no role to choose, and Edit goes back", async () => {
    // Arrange
    await renderApp({ url: "/create-account" });
    await screen.findByRole("header", { name: "Create your account" });

    // Act
    await fillDetails();

    // Assert
    expect(await screen.findByPlaceholderText("Password")).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("Confirm password")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "Advisor" })).toBeNull();
    expect(screen.queryByRole("radio", { name: "Student" })).toBeNull();
    expect(screen.getByText("sam@tulane.edu")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Edit name and email" }));
    expect(screen.getByPlaceholderText("you@tulane.edu").props.value).toBe("sam@tulane.edu");
  });

  test("a session answer signs the new student in and sends them to onboarding", async () => {
    // Arrange
    let sent;
    mockApi({
      "POST /auth/signup": () => json(NEW_STUDENT),
      "GET /students/morgan": json({ name: "Sam Rivers", transcript: [], targetRole: "Banker" }),
    });
    await renderApp({ url: "/create-account" });
    await screen.findByRole("header", { name: "Create your account" });
    await fill();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));

    // Assert
    expect(await screen.findByRole("header", { name: "Load your student profile" })).toBeOnTheScreen();
    sent = fetch.mock.calls.find(([, init]) => init.method === "POST")[1];
    /* no role: the server makes an advisor only for an email on its reserved list */
    expect(JSON.parse(sent.body)).toEqual({ name: "Sam Rivers", email: "sam@tulane.edu", password: "pw-test" });
    expect((await savedSession()).token).toBe("new-token");
  });

  test("a 202 shows its message and signs nobody in", async () => {
    // Arrange
    mockApi({ "POST /auth/signup": json({ message: "Check your email to confirm your account." }, 202) });
    await renderApp({ url: "/create-account" });
    await screen.findByRole("header", { name: "Create your account" });
    await fill();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));

    // Assert
    expect(await screen.findByText("Check your email to confirm your account.")).toBeOnTheScreen();
    expect(await savedSession()).toBeNull();
  });

  test("passwords that differ are refused before anything is sent", async () => {
    // Arrange
    mockApi({});
    await renderApp({ url: "/create-account" });
    await screen.findByRole("header", { name: "Create your account" });
    await fill({ confirm: "other" });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));

    // Assert
    expect(await screen.findByText("Those passwords do not match.")).toBeOnTheScreen();
    expect(fetch).not.toHaveBeenCalled();
  });
});
