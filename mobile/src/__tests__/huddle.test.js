import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import * as SecureStore from "expo-secure-store";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { Huddle } from "../components/Huddle";
import { useTopInset } from "../components/huddle/HuddleBar";
import { clockTime } from "../lib/advisingMeeting";
import { SessionProvider } from "../lib/session";
import { HUDDLE_POLL_MS, HuddleProvider } from "../lib/useHuddle";
import { ADVISOR, ALUMNI, STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

const STARTS_AT = "2026-12-06T10:00:00-06:00";
/* 44 minutes and 12 seconds into the session */
const NOW = new Date(new Date(STARTS_AT).getTime() + (44 * 60 + 12) * 1000);
const SINCE = `Session under way since ${clockTime(new Date(STARTS_AT))}`;

const RESUME = {
  header: { name: "Morgan Thibodaux", contactLine: "morgan@tulane.edu" },
  sections: [],
  fileName: "resume.pdf",
  updatedAt: "2026-12-07T15:00:00Z",
};

const person = (overrides) => ({
  id: 1,
  name: "Bill Hudlow",
  initials: "BH",
  role: "ADVISOR",
  character: { peepId: 13, skin: "#e3b394", clothes: null },
  joined: false,
  ...overrides,
});

const student = (joined) =>
  person({ id: 5, name: "Morgan Thibodaux", initials: "MT", role: "STUDENT", character: { peepId: 4, skin: null, clothes: null }, joined });

/* the student's view: Bill is the other person */
const huddle = ({ youJoined = false, withJoined = false } = {}) => ({
  appointmentId: 40,
  startsAt: STARTS_AT,
  endsAt: "2026-12-06T10:30:00-06:00",
  you: student(youJoined),
  with: person({ joined: withJoined }),
});

/* the advisor's view: Bill is you, Morgan the other person */
const advisorHuddle = ({ youJoined = true, withJoined = false } = {}) => ({
  ...huddle(),
  you: person({ joined: youJoined }),
  with: student(withJoined),
});

/* the alum's view of a huddle Bill started with them */
const alumHuddle = ({ youJoined = false } = {}) => ({
  ...huddle(),
  you: person({ id: 9, name: "Anna Chen", initials: "AC", role: "ALUMNI", joined: youJoined }),
  with: person({ joined: true }),
});

/** Where a testID first shows in the rendered tree, walked depth first, to compare which comes first. */
function placeOf(testID) {
  const ids = [];
  const walk = (node) => {
    if (!node || typeof node === "string") return;
    if (node.props?.testID) ids.push(node.props.testID);
    node.children?.forEach(walk);
  };
  walk(screen.container);
  return ids.indexOf(testID);
}

describe("the huddle card", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test("with the other person in: who is here, the live timer from the start and the since line", async () => {
    // Arrange
    await render(<Huddle huddle={huddle({ withJoined: true })} onToggle={() => {}} />);

    // Act
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });

    // Assert
    expect(screen.getByText("Bill is here")).toBeOnTheScreen();
    expect(screen.getByText("LIVE 00:44:13")).toBeOnTheScreen();
    expect(screen.getByText(SINCE)).toBeOnTheScreen();
    expect(screen.getByTestId("huddle-with")).toBeOnTheScreen();
  });

  test("waiting for the other person once you are in", async () => {
    // Arrange and Act
    await render(<Huddle huddle={advisorHuddle({ youJoined: true, withJoined: false })} onToggle={() => {}} />);

    // Assert
    expect(screen.getByText("Waiting for Morgan")).toBeOnTheScreen();
    expect(screen.getByText("LIVE 00:44:12")).toBeOnTheScreen();
    expect(screen.getByText(SINCE)).toBeOnTheScreen();
  });

  test("before you are in it offers Join huddle and nothing else", async () => {
    // Arrange
    const onToggle = jest.fn();
    await render(<Huddle huddle={huddle({ withJoined: true })} onToggle={onToggle} />);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Join huddle" }));

    // Assert
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Mute" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Leave" })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("huddle-you")).not.toBeOnTheScreen();
  });

  test("once you are in, your face shows beside theirs with Mute, More options and Leave", async () => {
    // Arrange
    const onToggle = jest.fn();
    await render(<Huddle huddle={huddle({ youJoined: true, withJoined: true })} onToggle={onToggle} />);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Mute" }));

    // Assert
    expect(screen.getByTestId("huddle-you")).toBeOnTheScreen();
    expect(screen.getByTestId("huddle-with")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Unmute" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "More options" })).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Leave" }));

    // Assert
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  test("an advisor given onFinish gets Finish meeting, which hands the huddle back", async () => {
    // Arrange
    const onFinish = jest.fn();
    const live = advisorHuddle({ withJoined: true });
    await render(<Huddle huddle={live} onToggle={() => {}} onFinish={onFinish} />);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Finish meeting" }));

    // Assert
    expect(onFinish).toHaveBeenCalledWith(live);
  });

  test("an advisor in a huddle with an alum gets Finish meeting too", async () => {
    // Arrange and Act
    const withAlum = { ...advisorHuddle(), with: person({ id: 9, name: "Anna Chen", role: "ALUMNI" }) };
    await render(<Huddle huddle={withAlum} onToggle={() => {}} onFinish={() => {}} />);

    // Assert
    expect(screen.getByText("Waiting for Anna")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Finish meeting" })).toBeOnTheScreen();
  });

  test("a student never gets Finish meeting", async () => {
    // Arrange and Act
    await render(<Huddle huddle={huddle({ youJoined: true, withJoined: true })} onToggle={() => {}} onFinish={() => {}} />);

    // Assert
    expect(screen.queryByRole("button", { name: "Finish meeting" })).not.toBeOnTheScreen();
  });

  test("an alum never gets Finish meeting", async () => {
    // Arrange and Act
    await render(<Huddle huddle={alumHuddle({ youJoined: true })} onToggle={() => {}} onFinish={() => {}} />);

    // Assert
    expect(screen.queryByRole("button", { name: "Finish meeting" })).not.toBeOnTheScreen();
  });

  test("without onFinish nobody gets Finish meeting", async () => {
    // Arrange and Act
    await render(<Huddle huddle={advisorHuddle({ withJoined: true })} onToggle={() => {}} />);

    // Assert
    expect(screen.queryByRole("button", { name: "Finish meeting" })).not.toBeOnTheScreen();
  });

  test("at 390 pt no button shrinks under 44 pt and the name line is never cut", async () => {
    // Arrange and Act
    await render(<Huddle huddle={advisorHuddle({ withJoined: true })} onToggle={() => {}} onFinish={() => {}} />);

    // Assert
    for (const name of ["Mute", "More options", "Leave", "Finish meeting"]) {
      expect(screen.getByRole("button", { name })).toHaveStyle({ minWidth: 44, minHeight: 44, flexShrink: 0 });
    }
    expect(screen.getByText("Morgan is here").props.numberOfLines).toBeUndefined();
  });
});

describe("the top inset under a huddle", () => {
  const INSETS = { top: 47, bottom: 34, left: 0, right: 0 };

  function Probe() {
    return <Text testID="top">{String(useTopInset())}</Text>;
  }

  async function renderProbe() {
    await SecureStore.setItemAsync("streetcar.session", JSON.stringify(STUDENT));
    await render(
      <SafeAreaInsetsContext.Provider value={INSETS}>
        <SessionProvider>
          <HuddleProvider>
            <Probe />
          </HuddleProvider>
        </SessionProvider>
      </SafeAreaInsetsContext.Provider>,
    );
  }

  test("is the status bar's while no huddle shows", async () => {
    // Arrange
    mockApi({ "GET /me/huddle": json(null, 204) });

    // Act
    await renderProbe();

    // Assert
    expect(await screen.findByText("47")).toBeOnTheScreen();
  });

  test("is nothing while the huddle sits above the screen", async () => {
    // Arrange
    mockApi({ "GET /me/huddle": json(huddle({ withJoined: true })) });

    // Act
    await renderProbe();

    // Assert
    expect(await screen.findByText("0")).toBeOnTheScreen();
  });
});

describe("the huddle above every screen", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("sits above the header on a tab, joins, and sees the advisor arrive", async () => {
    // Arrange
    jest.useFakeTimers({ now: NOW });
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
    expect(await screen.findByText("Waiting for Bill")).toBeOnTheScreen();
    expect(placeOf("huddle")).toBeGreaterThan(-1);
    expect(placeOf("huddle")).toBeLessThan(placeOf("header-character"));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Join huddle" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/me/huddle/join")).toHaveLength(1);
    expect(await screen.findByRole("button", { name: "Leave" })).toBeOnTheScreen();
    expect(screen.getByTestId("huddle-you")).toBeOnTheScreen();

    // Act: the advisor joins, and the next read shows it
    advisorIn = true;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(HUDDLE_POLL_MS);
    });

    // Assert
    expect(await screen.findByText("Bill is here")).toBeOnTheScreen();
  });

  test("RoleTabs draws no huddle and reads none of its own: one card, one read", async () => {
    // Arrange
    jest.useFakeTimers({ now: NOW });
    const fetchMock = mockApi({
      "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }),
      "GET /me/huddle": json(huddle({ withJoined: true })),
    });

    // Act
    await renderApp({ session: STUDENT });
    await screen.findByText("Bill is here");

    // Assert
    expect(screen.getAllByTestId("huddle")).toHaveLength(1);
    expect(bodiesSent(fetchMock, "GET", "/me/huddle")).toHaveLength(1);
  });

  test("a join answered 404 takes the card away", async () => {
    // Arrange
    jest.useFakeTimers({ now: NOW });
    mockApi({
      "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }),
      "GET /me/huddle": json(huddle({ withJoined: true })),
      "POST /me/huddle/join": json({ message: "No session is under way." }, 404),
    });
    await renderApp({ session: STUDENT });
    await screen.findByText("Bill is here");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Join huddle" }));

    // Assert
    expect(screen.queryByTestId("huddle")).not.toBeOnTheScreen();
  });

  test("sits above a pushed screen: a student's resume the advisor opened", async () => {
    // Arrange
    jest.useFakeTimers({ now: NOW });
    mockApi({
      "GET /resumes/3": json(RESUME),
      "GET /me/huddle": json(advisorHuddle({ withJoined: false })),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/resumes/3" });

    // Assert
    expect(await screen.findByText("Waiting for Morgan")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Leave" })).toBeOnTheScreen();
    /* the advisor finishes the meeting from any screen: it opens the wrap-up on Today */
    expect(screen.getByRole("button", { name: "Finish meeting" })).toBeOnTheScreen();
  });

  test("an alum sees the huddle an advisor started and joins only by pressing Join", async () => {
    // Arrange
    jest.useFakeTimers({ now: NOW });
    let alumIn = false;
    const fetchMock = mockApi({
      "GET /me/huddle": () => json(alumHuddle({ youJoined: alumIn })),
      "POST /me/huddle/join": () => {
        alumIn = true;
        return json(alumHuddle({ youJoined: true }));
      },
    });
    await renderApp({ session: ALUMNI, url: "/alumni" });
    expect(await screen.findByText("Bill is here")).toBeOnTheScreen();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(HUDDLE_POLL_MS);
    });
    expect(bodiesSent(fetchMock, "POST", "/me/huddle/join")).toHaveLength(0);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Join huddle" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/me/huddle/join")).toHaveLength(1);
    expect(await screen.findByRole("button", { name: "Leave" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Finish meeting" })).not.toBeOnTheScreen();
  });

  test("shows nothing when no appointment is under way", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /advisors/bill/dashboard": json({ advisor: {}, schedule: [], updates: [], alumniRadar: [] }),
      "GET /me/huddle": json(null, 204),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(bodiesSent(fetchMock, "GET", "/me/huddle").length).toBeGreaterThan(0);
    expect(screen.queryByTestId("huddle")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Join huddle" })).not.toBeOnTheScreen();
  });
});
