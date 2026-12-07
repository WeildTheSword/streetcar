import { AccessibilityInfo, Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { HeartButton } from "../components/HeartButton";
import { useSchedule } from "../lib/useSchedule";

const hidden = { includeHiddenElements: true };
const LABEL = "Save FINE 4150 to your schedule";

function Probe() {
  const [codes, toggle] = useSchedule("test-heart");
  return (
    <>
      <Text testID="codes">{JSON.stringify(codes)}</Text>
      <Text onPress={() => toggle("FINE 4150")}>toggle</Text>
    </>
  );
}

describe("HeartButton", () => {
  afterEach(() => jest.restoreAllMocks());

  test("calls onPress and its checked state follows on", async () => {
    // Arrange
    const onPress = jest.fn();
    const { rerender } = await render(<HeartButton on={false} onPress={onPress} label={LABEL} />);
    await act(async () => {});

    // Act
    await fireEvent.press(screen.getByRole("togglebutton", { name: LABEL }));
    await rerender(<HeartButton on onPress={onPress} label={LABEL} />);

    // Assert
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("togglebutton", { name: LABEL }).props.accessibilityState).toEqual({ checked: true });
  });

  test("with motion on, turning it on bursts particles that screen readers skip", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const { rerender } = await render(<HeartButton on={false} onPress={() => {}} label={LABEL} />);
    await act(async () => {});
    expect(screen.queryByTestId("heart-particles", hidden)).toBeNull();

    // Act
    await fireEvent.press(screen.getByRole("togglebutton", { name: LABEL }));
    await rerender(<HeartButton on onPress={() => {}} label={LABEL} />);

    // Assert
    const burst = screen.getByTestId("heart-particles", hidden);
    expect(burst.props.accessibilityElementsHidden).toBe(true);
  });

  test("with Reduce Motion on, there are no particles", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const { rerender } = await render(<HeartButton on={false} onPress={() => {}} label={LABEL} />);
    await act(async () => {});

    // Act
    await fireEvent.press(screen.getByRole("togglebutton", { name: LABEL }));
    await rerender(<HeartButton on onPress={() => {}} label={LABEL} />);

    // Assert
    expect(screen.queryByTestId("heart-particles", hidden)).toBeNull();
  });
});

describe("useSchedule", () => {
  afterEach(() => SecureStore.deleteItemAsync("streetcar.schedule.test-heart"));

  test("toggle adds then removes a code and persists it on this phone", async () => {
    // Arrange
    await render(<Probe />);
    await act(async () => {});

    // Act
    await fireEvent.press(screen.getByText("toggle"));
    const added = await SecureStore.getItemAsync("streetcar.schedule.test-heart");
    const shownAdded = screen.getByTestId("codes").props.children;
    await fireEvent.press(screen.getByText("toggle"));
    const removed = await SecureStore.getItemAsync("streetcar.schedule.test-heart");

    // Assert
    expect(JSON.parse(added)).toEqual(["FINE 4150"]);
    expect(shownAdded).toBe('["FINE 4150"]');
    expect(JSON.parse(removed)).toEqual([]);
  });
});
