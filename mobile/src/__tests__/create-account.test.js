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
async function fill({ confirm = "pw-test-1234" } = {}) {
  await fillDetails();
  await fireEvent.changeText(await screen.findByPlaceholderText("Password"), "pw-test-1234");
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
    expect(JSON.parse(sent.body)).toEqual({ name: "Sam Rivers", email: "sam@tulane.edu", password: "pw-test-1234" });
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

  test("passwords that differ keep Create account disabled and say so, and nothing is sent", async () => {
    // Arrange
    mockApi({});
    await renderApp({ url: "/create-account" });
    await screen.findByRole("header", { name: "Create your account" });

    // Act
    await fill({ confirm: "other-pass-1" });

    // Assert
    expect(screen.getByText("Those passwords do not match.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();
    expect(fetch).not.toHaveBeenCalled();
  });

  test("Create account waits for 8 characters, with a hint saying so", async () => {
    // Arrange
    mockApi({});
    await renderApp({ url: "/create-account" });
    await screen.findByRole("header", { name: "Create your account" });
    await fillDetails();
    await fireEvent.changeText(await screen.findByPlaceholderText("Password"), "short12");
    await fireEvent.changeText(screen.getByPlaceholderText("Confirm password"), "short12");

    // Assert (seven characters)
    expect(screen.getByText("Use at least 8 characters, and type the same password twice.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Password"), "short123");
    await fireEvent.changeText(screen.getByPlaceholderText("Confirm password"), "short123");

    // Assert (eight characters)
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
  });

  test("the FERPA line shows on the password step and not on the first", async () => {
    // Arrange
    const line = /FERPA School-Official Authorization/;
    await renderApp({ url: "/create-account" });
    await screen.findByRole("header", { name: "Create your account" });
    expect(screen.queryByText(line)).toBeNull();

    // Act
    await fillDetails();

    // Assert
    expect(await screen.findByText(
      "By creating an account you agree to Streetcar reading only what you opt in to share under the FERPA School-Official Authorization.",
    )).toBeOnTheScreen();
  });
});
