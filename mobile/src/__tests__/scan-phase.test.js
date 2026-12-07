import * as SecureStore from "expo-secure-store";
import { AccessibilityInfo, Animated } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { ScanPhase } from "../components/onboarding/ScanPhase";
import { STAGES } from "../components/onboarding/data";
import { SessionProvider } from "../lib/session";
import { STUDENT, backToRealTimers, json, mockApi } from "../testing/renderApp";

/* the fingerprint scan's last step (SCRUM-154), drawn on its own: the
   steps checking off, then the strongest path with the student's character */

const SAVED = { peepId: 23, skin: "#cf9a7a", clothes: "#c9cff5" };

afterEach(async () => {
  await backToRealTimers();
  jest.restoreAllMocks();
});

/** The scan for Morgan at `stage`, signed in, with `onContinue` to watch. */
async function renderScan({ stage = STAGES.length, complete = true, character = SAVED, matchPercent = 82, onContinue = jest.fn() } = {}) {
  await SecureStore.setItemAsync("streetcar.session", JSON.stringify(STUDENT));
  mockApi({ "GET /me/character": character ? json(character) : json(null, 204) });
  await render(
    <SessionProvider>
      <ScanPhase
        firstName="Morgan"
        targetRole="Investment Banking Analyst"
        matchPercent={matchPercent}
        stage={stage}
        complete={complete}
        busy={false}
        error={null}
        onContinue={onContinue}
      />
    </SessionProvider>,
  );
  /* the session restored, Reduce Motion read, the character loaded */
  await act(async () => {});
  await act(async () => {});
  return onContinue;
}

describe("the fingerprint scan", () => {
  test("midway, the finished steps are checked, the next is under way and the rest wait", async () => {
    // Arrange
    const stage = 2;

    // Act
    await renderScan({ stage, complete: false });

    // Assert
    expect(screen.getByRole("header", { name: "Hold still, Morgan. This takes a moment." })).toBeOnTheScreen();
    expect(screen.getByText("Reading your transcript")).toBeOnTheScreen();
    expect(screen.queryByText(/registrar/i)).toBeNull();
    expect(screen.getByTestId("scan-step-0-check")).toBeOnTheScreen();
    expect(screen.getByTestId("scan-step-1-check")).toBeOnTheScreen();
    expect(screen.queryByTestId("scan-step-2-check")).toBeNull();
    expect(screen.getByLabelText("Scanning alumni graph, under way")).toBeOnTheScreen();
    expect(screen.getByLabelText("Assembling career fingerprint, waiting")).toBeOnTheScreen();
    expect(screen.queryByText("x")).toBeNull();
    expect(screen.queryByRole("button", { name: "Continue to my path" })).toBeNull();
  });

  test("complete, every step is checked and the strongest path lands with its match and the student's character", async () => {
    // Arrange
    const expected = STAGES.map((_, i) => `scan-step-${i}-check`);

    // Act
    await renderScan();

    // Assert
    expected.forEach((id) => expect(screen.getByTestId(id)).toBeOnTheScreen());
    STAGES.forEach((s) => expect(screen.getByLabelText(`${s.label}, done. ${s.detail}`)).toBeOnTheScreen());
    expect(screen.queryByText("x")).toBeNull();
    expect(screen.getByRole("header", { name: "Morgan, your fingerprint is ready." })).toBeOnTheScreen();
    expect(screen.getByText("Fingerprint complete")).toBeOnTheScreen();
    expect(screen.getByLabelText("Your strongest path is Investment Banking Analyst, 82% match.")).toBeOnTheScreen();
    expect(screen.getByText("Investment Banking Analyst")).toBeVisible();
    expect(screen.getByText("82% match")).toBeVisible();
    expect(screen.getByTestId("scan-character").props.nativeID).toBe("23");
    expect(screen.getByRole("button", { name: "Continue to my path" })).toBeOnTheScreen();
    expect(screen.getByText(/FERPA School-Official Authorization/)).toBeOnTheScreen();
  });

  test("Continue goes on as before", async () => {
    // Arrange
    const onContinue = await renderScan();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Continue to my path" }));

    // Assert
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  test("a student with no character gets the streetcar and its people instead, and no match when it is unknown", async () => {
    // Arrange
    const character = null;

    // Act
    await renderScan({ character, matchPercent: null });

    // Assert
    expect(screen.queryByTestId("scan-character")).toBeNull();
    expect(screen.getByRole("image", { name: "Streetcar" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Your strongest path is Investment Banking Analyst.")).toBeOnTheScreen();
    expect(screen.queryByText(/% match/)).toBeNull();
  });

  test("under Reduce Motion everything is there at once and nothing moves", async () => {
    // Arrange
    const spring = jest.spyOn(Animated, "spring");
    const timing = jest.spyOn(Animated, "timing");

    // Act
    await renderScan();

    // Assert
    expect(spring).not.toHaveBeenCalled();
    expect(timing).not.toHaveBeenCalled();
    STAGES.forEach((s) => expect(screen.getByText(s.label)).toBeVisible());
    expect(screen.getByText(STAGES[0].detail)).toBeVisible();
    expect(screen.getByTestId("scan-character")).toBeVisible();
    expect(screen.getByText("Continue to my path")).toBeVisible();
  });

  test("with motion allowed, the steps enter in turn, each check pops in and Continue rises in last", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const spring = jest.spyOn(Animated, "spring");
    const timing = jest.spyOn(Animated, "timing");

    // Act
    await renderScan();

    // Assert
    const delays = spring.mock.calls.map(([, config]) => config.delay).filter((d) => d !== undefined);
    expect(delays).toEqual(expect.arrayContaining([0, 90, 180, 270]));
    const pops = spring.mock.calls.filter(([, config]) => config.stiffness === 260);
    expect(pops).toHaveLength(STAGES.length);
    pops.forEach(([, config]) => expect(config.useNativeDriver).toBe(true));
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ delay: 210, useNativeDriver: true }));
    expect(screen.getByTestId("scan-result", { includeHiddenElements: true })).toBeOnTheScreen();
  });
});
