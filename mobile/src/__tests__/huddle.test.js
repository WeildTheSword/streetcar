import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Animated } from "react-native";
import { Huddle, nextTalker } from "../components/Huddle";
import { HUDDLE_POLL_MS } from "../lib/useHuddle";
import { ADVISOR, STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

const person = (overrides) => ({
  id: 1,
  name: "Bill Hudlow",
  initials: "BH",
  role: "ADVISOR",
  character: { peepId: 13, skin: "#e3b394", clothes: null },
  joined: false,
  ...overrides,
});

const huddle = ({ youJoined = false, withJoined = false } = {}) => ({
  appointmentId: 40,
  startsAt: "2026-12-06T10:00:00-06:00",
  endsAt: "2026-12-06T10:30:00-06:00",
  you: person({ id: 5, name: "Morgan Thibodaux", initials: "MT", role: "STUDENT", character: null, joined: youJoined }),
  with: person({ joined: withJoined }),
});

describe("the huddle card", () => {
  test("names the session and shows the other person once they are in", async () => {
    // Arrange and Act
    await render(<Huddle huddle={huddle({ withJoined: true })} onToggle={() => {}} />);

    // Assert
    expect(screen.getByRole("header", { name: "Huddle" })).toBeOnTheScreen();
    expect(screen.getByText("Your session with Bill Hudlow")).toBeOnTheScreen();
    expect(screen.getByText("Bill Hudlow")).toBeOnTheScreen();
    expect(screen.getByTestId("huddle-character-1")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Join huddle" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Mute" })).not.toBeOnTheScreen();
  });

  test("says nobody has joined while the room is empty", async () => {
    // Arrange and Act
    await render(<Huddle huddle={huddle()} onToggle={() => {}} />);

    // Assert
    expect(screen.getByText("Nobody has joined yet")).toBeOnTheScreen();
    expect(screen.queryAllByTestId("huddle-person")).toHaveLength(0);
  });

  test("once you are in, shows you by your initials and lets you mute and unmute", async () => {
    // Arrange
    await render(<Huddle huddle={huddle({ youJoined: true, withJoined: true })} onToggle={() => {}} />);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Mute" }));

    // Assert
    expect(screen.getByText("You")).toBeOnTheScreen();
    expect(screen.getByText("MT")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Unmute" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Leave" })).toBeOnTheScreen();
  });

  test("Join huddle asks to join", async () => {
    // Arrange
    const onToggle = jest.fn();
    await render(<Huddle huddle={huddle()} onToggle={onToggle} />);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Join huddle" }));

    // Assert
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  test("the wave sits on whoever is talking once you are in", async () => {
    // Arrange and Act
    await render(<Huddle huddle={huddle({ youJoined: true, withJoined: true })} onToggle={() => {}} />);

    // Assert: the first turn is the other person's
    expect(screen.getAllByTestId("huddle-wave")).toHaveLength(1);
  });

  test("without Reduce Motion an arrival pops in on the source's spring and the wave moves", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const spring = jest.spyOn(Animated, "spring");
    const loop = jest.spyOn(Animated, "loop");

    // Act
    await render(<Huddle huddle={huddle({ youJoined: true, withJoined: true })} onToggle={() => {}} />);

    // Assert
    expect(spring).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ stiffness: 500, damping: 18 }));
    expect(loop).toHaveBeenCalled();
  });

  test("the wave moves one or two along and never lands on you while muted", () => {
    // Arrange
    jest.spyOn(Math, "random").mockReturnValue(0);

    // Act and Assert
    expect(nextTalker(0, 2, 1, false)).toBe(1);
    expect(nextTalker(0, 2, 1, true)).toBe(0);
    expect(nextTalker(0, 1, 0, true)).toBe(-1);
    expect(nextTalker(0, 0, -1, false)).toBe(-1);
  });
});

describe("the huddle on the student and advisor sides", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("pins the huddle at the top of the student side, joins it and sees the advisor arrive", async () => {
    // Arrange
    let advisorIn = false;
    let studentIn = false;
    const fetchMock = mockApi({
      "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }),
      "GET /me/huddle": () => json(huddle({ youJoined: studentIn, withJoined: advisorIn })),
      "POST /me/huddle/join": () => {
        studentIn = true;
        return json(huddle({ youJoined: true, withJoined: advisorIn }));
      },
    });
    await renderApp({ session: STUDENT });
    expect(await screen.findByText("Your session with Bill Hudlow")).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Join huddle" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/me/huddle/join")).toHaveLength(1);
    expect(await screen.findByRole("button", { name: "Leave" })).toBeOnTheScreen();
    expect(screen.getAllByTestId("huddle-person")).toHaveLength(1);
    expect(screen.queryByTestId("huddle-character-1")).not.toBeOnTheScreen();

    // Act: the advisor joins, and the next read shows it
    advisorIn = true;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(HUDDLE_POLL_MS);
    });

    // Assert
    expect(await screen.findByTestId("huddle-character-1")).toBeOnTheScreen();
    expect(screen.getAllByTestId("huddle-person")).toHaveLength(2);
  });

  test("shows nothing on the advisor side when no appointment is under way", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /advisors/bill/dashboard": json({ advisor: {}, schedule: [], updates: [], alumniRadar: [] }),
      "GET /me/huddle": json(null, 204),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(bodiesSent(fetchMock, "GET", "/me/huddle").length).toBeGreaterThan(0);
    expect(screen.queryByText("Huddle")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Join huddle" })).not.toBeOnTheScreen();
  });
});
