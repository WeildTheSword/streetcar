import { AccessibilityInfo, Animated, Text } from "react-native";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { AvatarGroup } from "../components/AvatarGroup";
import { useClassmates } from "../lib/useClassmates";
import { STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const hidden = { includeHiddenElements: true };

const CATALOG = [
  {
    code: "FINE 4170",
    title: "Financial Modeling",
    credits: 3,
    creditsText: "3",
    description: "Building valuation models in Excel.",
    term: "Fall 2026",
    sections: [
      { crn: "12345", section: "01", instructor: "C. Edward Fee", meeting: "MW 3:30-4:45 pm", location: "Goldring 101", rating: null },
      { crn: "12346", section: "02", instructor: null, meeting: null, location: "Online", rating: null },
    ],
  },
];

const SAM = { name: "Sam R.", initials: "SR", character: { peepId: 45, skin: "#e3b394", clothes: "#bfddf3" } };
const ANA = { name: "Ana P.", initials: "AP", character: null };
const JO = { name: "Jo K.", initials: "JK", character: null };
const person = (n) => ({ name: `Student${n} L.`, initials: `S${n}`, character: null });

const savedCourse = (code, crn) => ({
  code,
  title: `${code} title`,
  credits: 3,
  instructor: "Dr. Roux",
  meeting: "MW 3:30-4:45 pm",
  section: crn ? "01" : null,
  crn,
  rating: null,
});

describe("classmates on Catalogue and My schedule", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("a section someone else has saved shows their avatars, labelled with every name", async () => {
    // Arrange
    mockApi({
      "GET /catalog?q=&limit=50&term=202630": json(CATALOG),
      "GET /me/schedule": json([]),
      "GET /me/classmates?keys=12345,12346": json({ 12345: { total: 3, people: [SAM, ANA, JO] } }),
    });

    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "FINE 4170 · Financial Modeling" }));

    // Assert
    const group = await screen.findByLabelText("3 classmates: Sam R., Ana P. and Jo K.");
    expect(within(group).getByRole("button", { name: "Sam R." })).toBeOnTheScreen();
    expect(within(group).getByTestId("avatar-figure")).toBeOnTheScreen();
    expect(within(group).getByText("AP")).toBeOnTheScreen();
    expect(screen.getAllByTestId("avatar-group")).toHaveLength(1);
  });

  test("all the sections on screen are asked about in one request", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /catalog?q=&limit=50&term=202630": json(CATALOG),
      "GET /me/schedule": json([]),
      "GET /me/classmates?keys=12345,12346": json({}),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("FINE 4170 · Financial Modeling");

    // Assert
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("http://api.test/me/classmates?keys=12345,12346", expect.anything()),
    );
    const asked = fetchMock.mock.calls.filter(([url]) => url.includes("/me/classmates"));
    expect(asked.every(([url]) => url === "http://api.test/me/classmates?keys=12345,12346")).toBe(true);
  });

  test("with nobody else in a section, no group is drawn", async () => {
    // Arrange
    mockApi({
      "GET /catalog?q=&limit=50&term=202630": json(CATALOG),
      "GET /me/schedule": json([]),
      "GET /me/classmates?keys=12345,12346": json({}),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("FINE 4170 · Financial Modeling");
    await act(async () => {});

    // Assert
    expect(screen.queryByTestId("avatar-group")).toBeNull();
  });

  test("each saved course on the schedule shows who else saved it, read again after an unheart", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /me/schedule": json([savedCourse("FINE 4170", "12345"), savedCourse("ECON 3000", null)]),
      "GET /me/classmates?keys=12345,ECON%203000": json({ "ECON 3000": { total: 1, people: [ANA] } }),
      "GET /me/classmates?keys=ECON%203000": json({ "ECON 3000": { total: 2, people: [ANA, JO] } }),
      "DELETE /me/schedule/12345": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: "/student/courses?term=202710&tab=schedule" });
    expect(await screen.findByLabelText("1 classmate: Ana P.")).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("togglebutton", { name: "Remove FINE 4170 from your schedule" }));

    // Assert
    expect(await screen.findByLabelText("2 classmates: Ana P. and Jo K.")).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/me/classmates?keys=ECON%203000", expect.anything());
  });
});

describe("AvatarGroup", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("more people than fit end in a +N circle, and the label counts them all", async () => {
    // Arrange
    const people = [1, 2, 3, 4, 5, 6, 7, 8].map(person);

    // Act
    await render(<AvatarGroup people={people} total={14} max={5} />);
    await act(async () => {});

    // Assert
    expect(screen.getAllByRole("button")).toHaveLength(5);
    expect(screen.getByText("+9")).toBeOnTheScreen();
    expect(screen.getByLabelText("9 more classmates")).toBeOnTheScreen();
    expect(
      screen.getByLabelText("14 classmates: Student1 L., Student2 L., Student3 L., Student4 L., Student5 L. and 9 more"),
    ).toBeOnTheScreen();
  });

  test("nobody to show draws nothing", async () => {
    // Act
    await render(<AvatarGroup people={[]} total={0} />);

    // Assert
    expect(screen.toJSON()).toBeNull();
  });

  test("pressing an avatar lifts it and shows its name in the one tooltip, which moves to the next pressed", async () => {
    // Arrange
    await render(<AvatarGroup people={[SAM, ANA, JO]} total={3} size={30} />);
    await act(async () => {});
    expect(screen.queryByTestId("avatar-tooltip", hidden)).toBeNull();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Sam R." }));

    // Assert: under Reduce Motion the avatar is up at once
    const tooltip = screen.getByTestId("avatar-tooltip", hidden);
    expect(within(tooltip).getByText("Sam R.", hidden)).toBeOnTheScreen();
    expect(tooltip.props.accessibilityElementsHidden).toBe(true);
    expect(screen.getAllByTestId("avatar-slot")[0]).toHaveStyle({ transform: [{ translateY: -9 }] });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Jo K." }));

    // Assert
    expect(screen.getAllByTestId("avatar-tooltip", hidden)).toHaveLength(1);
    expect(within(screen.getByTestId("avatar-tooltip", hidden)).getByText("Jo K.", hidden)).toBeOnTheScreen();
    expect(screen.getAllByTestId("avatar-slot")[0]).toHaveStyle({ transform: [{ translateY: 0 }] });
    expect(screen.getAllByTestId("avatar-slot")[2]).toHaveStyle({ transform: [{ translateY: -9 }] });
  });

  test("after a tap the name goes again once the moment has passed", async () => {
    // Arrange
    jest.useFakeTimers();
    await render(<AvatarGroup people={[SAM, ANA]} total={2} />);
    await act(async () => {});
    await fireEvent.press(screen.getByRole("button", { name: "Ana P." }));

    // Act
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });

    // Assert
    expect(screen.queryByTestId("avatar-tooltip", hidden)).toBeNull();
    expect(screen.getAllByTestId("avatar-slot")[1]).toHaveStyle({ transform: [{ translateY: 0 }] });
  });

  test("with motion on, the press springs the avatar up and the tooltip glides to the next", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const spring = jest.spyOn(Animated, "spring");
    await render(<AvatarGroup people={[SAM, ANA]} total={2} size={30} />);
    await act(async () => {});

    // Act
    await fireEvent(screen.getByRole("button", { name: "Sam R." }), "pressIn");
    await fireEvent(screen.getByRole("button", { name: "Ana P." }), "pressIn");

    // Assert: Sam up on the bouncy spring, then down, Ana up, and the one tooltip gliding over to her
    const configs = spring.mock.calls.map(([, config]) => config);
    expect(configs).toEqual([
      { toValue: -9, stiffness: 300, damping: 17, mass: 1, useNativeDriver: true },
      { toValue: 0, stiffness: 300, damping: 17, mass: 1, useNativeDriver: true },
      { toValue: -9, stiffness: 300, damping: 17, mass: 1, useNativeDriver: true },
      { toValue: 21 + 15, stiffness: 400, damping: 29, mass: 1, useNativeDriver: true },
    ]);
    expect(within(screen.getByTestId("avatar-tooltip", hidden)).getByText("Ana P.", hidden)).toBeOnTheScreen();
  });
});

function Probe({ keys }) {
  const groups = useClassmates(keys);
  return <Text testID="groups">{JSON.stringify(Object.keys(groups))}</Text>;
}

describe("useClassmates", () => {
  afterEach(() => jest.restoreAllMocks());

  test("more keys than one request takes are split into requests of 60, and their answers merged", async () => {
    // Arrange
    const keys = Array.from({ length: 70 }, (_, i) => String(10000 + i));
    const fetchMock = jest.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      const asked = decodeURIComponent(url.split("keys=")[1]).split(",");
      return json({ [asked[0]]: { total: 1, people: [SAM] } });
    });

    // Act
    await render(<Probe keys={[...keys, keys[0], "", null]} />);

    // Assert
    await waitFor(() => expect(screen.getByTestId("groups")).toHaveTextContent('["10000","10060"]'));
    const sizes = fetchMock.mock.calls.map(([url]) => url.split("keys=")[1].split(",").length);
    expect(sizes).toEqual([60, 10]);
  });
});
