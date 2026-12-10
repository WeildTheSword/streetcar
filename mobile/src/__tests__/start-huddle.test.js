import { fireEvent, render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { HuddleBar } from "../components/huddle/HuddleBar";
import { StartHuddleButton } from "../components/huddle/StartHuddleButton";
import { Text } from "react-native";
import { SessionProvider, useSession } from "../lib/session";
import { HuddleProvider } from "../lib/useHuddle";
import { ADVISOR, ALUMNI, STUDENT, bodiesSent, json, mockApi } from "../testing/renderApp";

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, bottom: 34, left: 0, right: 0 } };

const STARTED = {
  appointmentId: 77,
  startsAt: new Date().toISOString(),
  endsAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
  you: { id: 1, name: "Bill Hudlow", initials: "BH", role: "ADVISOR", character: null, joined: true },
  with: { id: 9, name: "Anna Chen", initials: "AC", role: "ALUMNI", character: null, joined: false },
};

/* shows whose session was restored, so a test knows the button has had its chance to show */
function Who() {
  const { session } = useSession();
  return session ? <Text>{`Signed in as ${session.role}`}</Text> : null;
}

/** The button as a screen holds it, under the pinned huddle, for `session`. */
async function renderButton(session, props = {}) {
  await SecureStore.setItemAsync("streetcar.session", JSON.stringify(session));
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <SessionProvider>
        <HuddleProvider>
          <HuddleBar />
          <Who />
          <StartHuddleButton userId={9} {...props} />
        </HuddleProvider>
      </SessionProvider>
    </SafeAreaProvider>,
  );
}

describe("Start huddle", () => {
  test("an advisor starts one with anyone, and the card appears at once", async () => {
    // Arrange
    const onStarted = jest.fn();
    const fetchMock = mockApi({
      "GET /me/huddle": json(null, 204),
      "POST /advisor/huddles": json(STARTED, 201),
    });
    await renderButton(ADVISOR, { onStarted });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Start huddle" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/advisor/huddles")).toEqual([{ userId: 9 }]);
    expect(onStarted).toHaveBeenCalledWith(STARTED);
    expect(await screen.findByText("Waiting for Anna")).toBeOnTheScreen();
  });

  test("is disabled while the start is on its way", async () => {
    // Arrange
    mockApi({
      "GET /me/huddle": json(null, 204),
      "POST /advisor/huddles": () => new Promise(() => {}),
    });
    await renderButton(ADVISOR);

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Start huddle" }));

    // Assert
    expect(screen.getByRole("button", { name: "Start huddle" })).toBeDisabled();
  });

  test("a refusal shows the server's message under the button", async () => {
    // Arrange
    const onStarted = jest.fn();
    mockApi({
      "GET /me/huddle": json(null, 204),
      "POST /advisor/huddles": json({ message: "Finish the session under way first." }, 409),
    });
    await renderButton(ADVISOR, { onStarted });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Start huddle" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Finish the session under way first.");
    expect(onStarted).not.toHaveBeenCalled();
    expect(screen.queryByTestId("huddle")).not.toBeOnTheScreen();
  });

  test("a failure with no message says it could not start", async () => {
    // Arrange
    mockApi({
      "GET /me/huddle": json(null, 204),
      "POST /advisor/huddles": json({}, 500),
    });
    await renderButton(ADVISOR);

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Start huddle" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not start the huddle. Please try again.");
  });

  test("the icon size is a 44 pt button named Start huddle, with no words", async () => {
    // Arrange
    mockApi({ "GET /me/huddle": json(null, 204) });

    // Act
    await renderButton(ADVISOR, { size: "icon" });

    // Assert
    const button = await screen.findByRole("button", { name: "Start huddle" });
    expect(button).toHaveStyle({ minWidth: 44, minHeight: 44 });
    expect(screen.queryByText("Start huddle")).not.toBeOnTheScreen();
  });

  test.each([
    ["a student", STUDENT],
    ["an alum", ALUMNI],
  ])("renders nothing for %s", async (_, session) => {
    // Arrange
    mockApi({ "GET /me/huddle": json(null, 204) });

    // Act
    await renderButton(session);
    await screen.findByText(`Signed in as ${session.role}`);

    // Assert
    expect(screen.queryByRole("button", { name: "Start huddle" })).not.toBeOnTheScreen();
  });
});
