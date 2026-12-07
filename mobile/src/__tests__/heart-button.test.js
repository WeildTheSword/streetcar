import { AccessibilityInfo, Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { HeartButton } from "../components/HeartButton";
import { useSchedule } from "../lib/useSchedule";
import { bodiesSent, json, mockApi } from "../testing/renderApp";

const hidden = { includeHiddenElements: true };
const LABEL = "Save FINE 4150 to your schedule";

function Probe() {
  const [codes, toggle, , error] = useSchedule("test-heart");
  return (
    <>
      <Text testID="codes">{JSON.stringify(codes)}</Text>
      <Text testID="error">{error}</Text>
      <Text onPress={() => toggle({ code: "FINE 4150", title: "Derivatives", credits: 3 })}>toggle</Text>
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
  const ENTRY = { code: "FINE 4150", title: "Derivatives", credits: 3, instructor: null, meeting: null, section: null, crn: null, rating: null };

  test("toggle adds then removes an entry on the server, and the list follows at once", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /me/schedule": json([]),
      "POST /me/schedule": json(ENTRY, 201),
      "DELETE /me/schedule/FINE%204150": json(null, 204),
    });
    await render(<Probe />);
    await act(async () => {});

    // Act
    await fireEvent.press(screen.getByText("toggle"));
    const shownAdded = screen.getByTestId("codes").props.children;
    await fireEvent.press(screen.getByText("toggle"));
    const shownRemoved = screen.getByTestId("codes").props.children;

    // Assert
    expect(JSON.parse(shownAdded)).toEqual([{ code: "FINE 4150", title: "Derivatives", credits: 3 }]);
    expect(shownRemoved).toBe("[]");
    expect(bodiesSent(fetchMock, "POST", "/me/schedule")).toEqual([ENTRY]);
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/me/schedule/FINE%204150", expect.objectContaining({ method: "DELETE" }));
  });

  test("a heart pressed before the list has loaded is not lost when the list arrives", async () => {
    // Arrange
    let arrive;
    const late = new Promise((resolve) => (arrive = resolve));
    let reads = 0;
    mockApi({
      /* the first read began before the heart and says nothing is saved; the next one, after it, has it */
      "GET /me/schedule": () => (reads++ === 0 ? late : json([ENTRY])),
      "POST /me/schedule": json(ENTRY, 201),
    });
    await render(<Probe />);

    // Act
    await fireEvent.press(screen.getByText("toggle"));
    await act(async () => arrive(json([])));

    // Assert
    expect(JSON.parse(screen.getByTestId("codes").props.children)).toEqual([ENTRY]);
  });

  test("a heart the server refuses is undone and reported as an error", async () => {
    // Arrange
    mockApi({ "GET /me/schedule": json([]), "POST /me/schedule": json({ message: "No" }, 500) });
    await render(<Probe />);
    await act(async () => {});

    // Act
    await fireEvent.press(screen.getByText("toggle"));
    await act(async () => {});

    // Assert
    expect(screen.getByTestId("codes").props.children).toBe("[]");
    expect(screen.getByTestId("error").props.children).toBe("Could not save that. Check your connection and try again.");
  });
});
