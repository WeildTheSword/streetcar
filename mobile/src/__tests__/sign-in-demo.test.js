import { fireEvent, screen } from "@testing-library/react-native";
import { mockApi, renderApp } from "../testing/renderApp";

describe("the demo accounts on the log-in screen", () => {
  test.each([
    ["Student", "Morgan A. Thibodaux", "morgan@tulane.edu"],
    ["Advisor", "Bill Hudlow", "bill.hudlow@tulane.edu"],
    ["Alumni", "Sarah Kim", "sarah.kim@alumni.tulane.edu"],
  ])("tapping the %s account fills the email and password and does not sign in", async (label, name, email) => {
    // Arrange
    mockApi({});
    await renderApp({ url: "/sign-in" });
    await screen.findByRole("header", { name: "Welcome back" });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: `Fill in the ${label} demo account, ${name}` }));

    // Assert
    expect(screen.getByPlaceholderText("you@tulane.edu").props.value).toBe(email);
    expect(screen.getByPlaceholderText("Password").props.value).toBe("streetcar");
    expect(fetch).not.toHaveBeenCalled();
  });
});
