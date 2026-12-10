import { AccessibilityInfo, AppState } from "react-native";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { Dawn } from "../components/dawn/Dawn";
import { eyePair } from "../components/dawn/eyes";
import { markTourDue, tourKey } from "../lib/useGuide";
import * as SecureStore from "expo-secure-store";
import { ADVISOR, STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const FORWARD = eyePair(0, 0, 1);
const NEW_ADVISOR = { ...ADVISOR, hasCharacter: false, displayName: "Avery Stone" };
const CONSOLE = {
  advisor: { studentCount: 3, appointmentCount: 4 },
  nextAppointment: { time: "2:00 PM" },
  nextStudent: { name: "Morgan Thibodaux", targetRole: "Analyst", concerns: [], firms: [], conversations: [], strategies: [] },
  schedule: [],
  updates: [],
  alumniRadar: [],
};
const ADVISOR_ROUTES = {
  "GET /me/character": json(null, 204),
  "PUT /me/character": (init) => json(JSON.parse(init.body)),
  "GET /advisors/bill/dashboard": json(CONSOLE),
};
/* the tab bar is drawn, so the side has opened */
const tabBar = () => screen.findAllByTestId("tab-icon", { includeHiddenElements: true });

afterEach(async () => {
  await backToRealTimers();
});

/* what is drawn for an eye: its size, read off the rect */
const eye = (side) => {
  const { width, height } = screen.getByTestId(`dawn-eye-${side}`).props;
  return { width: Number(width), height: Number(height) };
};

/* every prop on Dawn's drawing that could take a touch, a press or a pointer */
function inputHandlers(root) {
  const found = [];
  const visit = (node) => {
    for (const name of Object.keys(node.props ?? {})) {
      if (/^on(Press|Touch|Responder|StartShouldSetResponder|MoveShouldSetResponder|Pointer|Mouse)/.test(name)) found.push(name);
    }
    node.children?.forEach((child) => typeof child === "object" && visit(child));
  };
  visit(root);
  return found;
}

describe("Dawn", () => {
  test("renders a Cube body with two Slant eyes facing forward", async () => {
    // Arrange
    jest.useFakeTimers();

    // Act
    await render(<Dawn size={100} follow={60} bounce={30} />);

    // Assert
    expect(screen.getByLabelText("Dawn, your guide")).toBeOnTheScreen();
    expect(screen.getByTestId("dawn-body")).toBeOnTheScreen();
    expect(eye("left")).toEqual({ width: FORWARD[0].w, height: FORWARD[0].h });
    expect(eye("right")).toEqual(eye("left"));
  });

  test("under Reduce Motion she holds still: no frame loop, eyes forward", async () => {
    // Arrange
    jest.useFakeTimers();
    const frames = jest.spyOn(globalThis, "requestAnimationFrame");
    await render(<Dawn cue={0} toward={{ x: 1, y: 1 }} />);

    // Act
    await act(async () => {
      jest.advanceTimersByTime(12_000);
    });

    // Assert
    expect(frames).not.toHaveBeenCalled();
    expect(eye("left")).toEqual({ width: FORWARD[0].w, height: FORWARD[0].h });
    expect(eye("right")).toEqual(eye("left"));
  });

  test("with motion on, her frame loop runs, and rests while the app is in the background", async () => {
    // Arrange
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    let onAppState = () => {};
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      onAppState = listener;
      return { remove: () => {} };
    });
    const frames = jest.spyOn(globalThis, "requestAnimationFrame");
    const stops = jest.spyOn(globalThis, "cancelAnimationFrame");
    await render(<Dawn />);
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    const runningFrames = frames.mock.calls.length;

    // Act
    await act(async () => onAppState("background"));
    const framesWhenBackgrounded = frames.mock.calls.length;
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });

    // Assert
    expect(runningFrames).toBeGreaterThan(1);
    expect(stops).toHaveBeenCalled();
    expect(frames.mock.calls.length).toBe(framesWhenBackgrounded);
  });

  test("nothing a finger does reaches her eyes: no touch or pointer handler, and touches do not move them", async () => {
    // Arrange
    jest.useFakeTimers();
    await render(<Dawn />);
    const dawn = screen.getByTestId("dawn");
    const before = [eye("left"), eye("right")];

    // Act
    await fireEvent(dawn, "touchStart", { nativeEvent: { locationX: 90, locationY: 10 } });
    await fireEvent(dawn, "touchMove", { nativeEvent: { locationX: 0, locationY: 100 } });

    // Assert
    expect(dawn.props.pointerEvents).toBe("none");
    expect(inputHandlers(dawn)).toEqual([]);
    expect([eye("left"), eye("right")]).toEqual(before);
  });
});

describe("Dawn's tour", () => {
  test("a new account that has made its character meets Dawn on reaching its side", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);
    await renderApp({ session: NEW_ADVISOR });
    await screen.findByRole("header", { name: "Make your character" });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "This is me" }));

    // Assert
    const guide = await screen.findByTestId("dawn-guide");
    expect(within(guide).getByRole("header", { name: "Hi, I'm Dawn." })).toBeOnTheScreen();
    expect(within(guide).getByText("1 of 3")).toBeOnTheScreen();
    expect(within(guide).getByTestId("dawn-eye-left")).toBeOnTheScreen();
    expect(within(guide).getByTestId("dawn-eye-right")).toBeOnTheScreen();
  });

  test("Next walks through each part of the side, and the last step puts her away", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);
    await markTourDue(ADVISOR);
    await renderApp({ session: ADVISOR, url: "/advisor" });
    const guide = await screen.findByTestId("dawn-guide");

    // Act
    await fireEvent.press(within(guide).getByRole("button", { name: "Next" }));
    const second = within(guide).getByRole("header").props.children;
    await fireEvent.press(within(guide).getByRole("button", { name: "Next" }));
    const lastCount = within(guide).getByText("3 of 3");
    await fireEvent.press(within(guide).getByRole("button", { name: "Got it" }));

    // Assert
    expect(second).toBe("Your console");
    expect(lastCount).toBeTruthy();
    expect(screen.queryByTestId("dawn-guide")).toBeNull();
    expect(await SecureStore.getItemAsync(tourKey(ADVISOR))).toBe("seen");
  });

  test("a step about a tab that is not in the bar is skipped", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ targetRole: "Banker" }) });
    await markTourDue(STUDENT);
    await renderApp({ session: STUDENT, url: "/student" });
    const guide = await screen.findByTestId("dawn-guide");
    const titles = [within(guide).getByRole("header").props.children];

    // Act
    await fireEvent.press(within(guide).getByRole("button", { name: "Next" }));
    titles.push(within(guide).getByRole("header").props.children);
    await fireEvent.press(within(guide).getByRole("button", { name: "Next" }));
    titles.push(within(guide).getByRole("header").props.children);

    // Assert
    expect(titles).toEqual(["Hi, I'm Dawn.", "Your portal", "Courses ranked by fit, not popularity"]);
    expect(within(guide).getByText("3 of 3")).toBeOnTheScreen();
    expect(within(guide).getByRole("button", { name: "Got it" })).toBeOnTheScreen();
  });

  test("Skip puts her away and she does not come back on the next launch", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);
    await markTourDue(ADVISOR);
    await renderApp({ session: ADVISOR, url: "/advisor" });
    await fireEvent.press(within(await screen.findByTestId("dawn-guide")).getByRole("button", { name: "Skip" }));
    expect(screen.queryByTestId("dawn-guide")).toBeNull();
    await backToRealTimers();

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect((await tabBar()).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("dawn-guide")).toBeNull();
    expect(await SecureStore.getItemAsync(tourKey(ADVISOR))).toBe("seen");
  });

  test("an account from before the tour, with nothing due, is not interrupted", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ targetRole: "Banker" }) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect((await tabBar()).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("dawn-guide")).toBeNull();
  });

  test("a new student meets her only after the onboarding", async () => {
    // Arrange
    const newStudent = { ...STUDENT, onboarded: false };
    await markTourDue(newStudent);
    mockApi({ "GET /students/morgan": json({ name: "Morgan Lee", transcript: [] }) });

    // Act
    await renderApp({ session: newStudent });

    // Assert
    expect(await screen.findByRole("header", { name: "Load your student profile" })).toBeOnTheScreen();
    expect(screen.queryByTestId("dawn-guide")).toBeNull();
  });

  test("Account's Show the tour again brings her back", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json({ targetRole: "Banker" }),
      "GET /account": json({ role: "STUDENT", email: "morgan@tulane.edu", submissionCount: 0, appointments: [], conversations: [] }),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    await fireEvent.press(await screen.findByRole("button", { name: "Your account" }));
    await screen.findByText("morgan@tulane.edu");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Show the tour again" }));

    // Assert
    const guide = await screen.findByTestId("dawn-guide");
    expect(within(guide).getByRole("header", { name: "Hi, I'm Dawn." })).toBeOnTheScreen();
  });
});
