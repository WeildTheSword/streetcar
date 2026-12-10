import * as SecureStore from "expo-secure-store";
import { AccessibilityInfo } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { ScanPhase } from "../components/onboarding/ScanPhase";
import { SessionProvider } from "../lib/session";
import { STUDENT, backToRealTimers, json, mockApi } from "../testing/renderApp";

/* the onboarding's last step (Task 8): the pastel Ticket scan, printing the student's own character */

const SAVED = { peepId: 23, skin: "#cf9a7a", clothes: "#c9cff5" };
const HIDDEN = { includeHiddenElements: true };

afterEach(async () => {
  await backToRealTimers();
  jest.restoreAllMocks();
});

/** The scan for Morgan, signed in, with their saved `character` and `onContinue` to watch. */
async function renderScan({ character = SAVED, percent = 82, error = null, onContinue = jest.fn() } = {}) {
  await SecureStore.setItemAsync("streetcar.session", JSON.stringify(STUDENT));
  mockApi({ "GET /me/character": character ? json(character) : json(null, 204) });
  await render(
    <SessionProvider>
      <ScanPhase
        name="Morgan Lee"
        program="Finance + Computer Science"
        classOf="May 2027"
        transcriptLine="34 credits · GPA 3.88"
        path="Investment Banker"
        percent={percent}
        busy={false}
        error={error}
        onContinue={onContinue}
      />
    </SessionProvider>,
  );
  /* the session restored, Reduce Motion read, the character loaded */
  await act(async () => {});
  await act(async () => {});
  return onContinue;
}

describe("the Ticket scan", () => {
  test("the card prints the student's own character, on the pastel ground inside ALL ABOARD", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);

    // Act
    await renderScan();

    // Assert
    expect(screen.getByTestId("pastel-background", HIDDEN)).toBeOnTheScreen();
    expect(screen.getByLabelText("All aboard.")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Hold still, Morgan." })).toBeOnTheScreen();
    expect(screen.getByText("Building your ticket")).toBeOnTheScreen();
    expect(screen.getByTestId("ticket-portrait-figure").props.nativeID).toBe("23");
    expect(screen.getByText("Class of May 2027")).toBeOnTheScreen();
  });

  test("a student with no character gets their initials on the card", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);

    // Act
    await renderScan({ character: null });

    // Assert
    expect(screen.queryByTestId("ticket-portrait-figure")).toBeNull();
    expect(screen.getByText("ML")).toBeOnTheScreen();
  });

  test("under Reduce Motion the finished ticket stands at once with the strongest path and its match", async () => {
    // Act
    await renderScan();

    // Assert
    expect(screen.getByTestId("pastel-background", HIDDEN)).toBeOnTheScreen();
    expect(screen.getByText("Your ticket is ready")).toBeOnTheScreen();
    expect(screen.getByText("Morgan, your strongest path is")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Investment Banker." })).toBeOnTheScreen();
    expect(screen.getByText("82% match")).toBeOnTheScreen();
    expect(screen.getByTestId("ticket-back-name")).toHaveTextContent("Morgan Lee");
    expect(screen.getByTestId("ticket-back-program")).toHaveTextContent("Finance + Computer Science");
    expect(screen.getByText("34 credits")).toBeOnTheScreen();
    expect(screen.getByText("GPA 3.88")).toBeOnTheScreen();
    expect(screen.getByText(/FERPA School-Official Authorization/)).toBeOnTheScreen();
    expect(screen.queryByText(/fingerprint/i)).toBeNull();
  });

  test("Continue to my path goes on, once", async () => {
    // Arrange
    const onContinue = await renderScan();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Continue to my path" }));

    // Assert
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  test("a match that is unknown is left out, and an error is shown above Continue", async () => {
    // Act
    await renderScan({ percent: null, error: "Something went wrong. Please try again." });

    // Assert
    expect(screen.queryByText(/% match/)).toBeNull();
    expect(screen.getByText("Something went wrong. Please try again.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continue to my path" })).toBeOnTheScreen();
  });
});
