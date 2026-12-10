import { fireEvent, screen } from "@testing-library/react-native";
import { ALUMNI, backToRealTimers, json, mockApi, renderApp, savedSession } from "../testing/renderApp";

const ACCOUNT = {
  name: "Rachel Stone",
  role: "ALUMNI",
  email: "rachel@tulane.edu",
  appointments: [],
  conversations: [],
  alumni: { school: "Freeman", gradYear: 2022, currentRole: "VP, Investment Banking, Goldman Sachs", city: "New York, NY" },
};
const SESSION = { ...ALUMNI, displayName: "Rachel Stone" };
const routes = (account = ACCOUNT) => ({ "GET /account": json(account), "GET /me/character": json(null, 204) });

afterEach(async () => {
  await backToRealTimers();
});

describe("the alum's Me tab", () => {
  test("the hero names the alum, their school and year, and their role in caps", async () => {
    // Arrange
    mockApi(routes());

    // Act
    await renderApp({ session: SESSION, url: "/alumni/me" });

    // Assert
    expect(await screen.findByText("ME.")).toBeOnTheScreen();
    expect(screen.getByText("RACHEL STONE. FREEMAN '22, VP, INVESTMENT BANKING, GOLDMAN SACHS.")).toBeOnTheScreen();
  });

  test("missing parts are left out of the hero line with their comma", async () => {
    // Arrange
    mockApi(routes({ ...ACCOUNT, alumni: { school: "Freeman", gradYear: 2022, currentRole: "", city: "" } }));

    // Act
    await renderApp({ session: SESSION, url: "/alumni/me" });

    // Assert
    expect(await screen.findByText("RACHEL STONE. FREEMAN '22.")).toBeOnTheScreen();
  });

  test("the profile card lists what is on file and the character card changes the character", async () => {
    // Arrange
    mockApi(routes());
    await renderApp({ session: SESSION, url: "/alumni/me" });

    // Act
    await screen.findByText("PROFILE");
    await fireEvent.press(screen.getByRole("button", { name: "Change character" }));

    // Assert
    expect(screen).toHavePathname("/character");
    expect(screen).toHaveSearchParams({ edit: "1" });
  });

  test("the profile card shows the facts", async () => {
    // Arrange
    mockApi(routes());

    // Act
    await renderApp({ session: SESSION, url: "/alumni/me" });

    // Assert
    expect(await screen.findByText("CHARACTER")).toBeOnTheScreen();
    expect(screen.getByLabelText("Email: rachel@tulane.edu")).toBeOnTheScreen();
    expect(screen.getByLabelText("Role: Alumni")).toBeOnTheScreen();
    expect(screen.getByLabelText("School: Freeman '22")).toBeOnTheScreen();
    expect(screen.getByLabelText("Current role: VP, Investment Banking, Goldman Sachs")).toBeOnTheScreen();
    expect(screen.getByLabelText("City: New York, NY")).toBeOnTheScreen();
    expect(screen.getByText("Signed in as rachel@tulane.edu")).toBeOnTheScreen();
  });

  test("Sign out asks first, then clears the session", async () => {
    // Arrange
    mockApi(routes());
    await renderApp({ session: SESSION, url: "/alumni/me" });
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));
    const confirm = await screen.findByText("Sign out of Streetcar?");

    // Act
    const buttons = screen.getAllByRole("button", { name: "Sign out" });
    await fireEvent.press(buttons[buttons.length - 1]);

    // Assert
    expect(confirm).toBeTruthy();
    expect(await screen.findByRole("button", { name: "I already have an account" })).toBeOnTheScreen();
    expect(await savedSession()).toBeNull();
  });

  test("while it loads it says so", async () => {
    // Arrange
    mockApi({ "GET /account": () => new Promise(() => {}), "GET /me/character": json(null, 204) });

    // Act
    await renderApp({ session: SESSION, url: "/alumni/me" });

    // Assert
    expect(await screen.findByText("Loading your account.")).toBeOnTheScreen();
  });

  test("when the account will not load it offers Try again", async () => {
    // Arrange
    mockApi({ "GET /account": json({ message: "no" }, 500), "GET /me/character": json(null, 204) });
    await renderApp({ session: SESSION, url: "/alumni/me" });

    // Act
    const retry = await screen.findByRole("button", { name: "Try again" });

    // Assert
    expect(screen.getByText("Unable to load your account. Please try again.")).toBeOnTheScreen();
    expect(retry).toBeOnTheScreen();
  });
});
