import { act, render, screen } from "@testing-library/react-native";
import { ConnectionNotice } from "../components/ConnectionNotice";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import {
  FIRST_PROBE_MS,
  PROBE_EVERY_MS,
  SLOW_PROBE_MS,
  resetConnectionStatus,
} from "../lib/connection";

beforeEach(() => {
  jest.useFakeTimers();
  resetConnectionStatus();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const wait = (ms) => act(async () => jest.advanceTimersByTime(ms));

describe("the connection notice", () => {
  test("shows nothing while the server answers, even with a 401", async () => {
    // Arrange
    jest.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, status: 401 });
    await render(<ConnectionNotice />);

    // Act
    await wait(FIRST_PROBE_MS + 10);

    // Assert
    expect(fetch).toHaveBeenCalledWith("http://api.test/courses", expect.any(Object));
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("says the server could not be reached, and clears when it is back", async () => {
    // Arrange
    jest.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ ok: true, status: 200 });
    await render(<ConnectionNotice />);

    // Act
    await wait(FIRST_PROBE_MS + 10);

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent(/could not be reached/);

    // Act
    await wait(PROBE_EVERY_MS + 10);

    // Assert
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("says the server is waking when a probe runs slow", async () => {
    // Arrange
    jest.spyOn(globalThis, "fetch").mockImplementation(() => new Promise(() => {}));
    await render(<ConnectionNotice />);

    // Act
    await wait(FIRST_PROBE_MS + SLOW_PROBE_MS + 10);

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent(/Starting the server.*three minutes/);
  });
});

describe("the connection notice over the huddle", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("stays above the pinned huddle and the screen when the server cannot be reached", async () => {
    // Arrange: a huddle under way, and a probe that gets no answer
    mockApi({
      "GET /resumes/3": json({ header: { name: "Morgan Thibodaux", contactLine: "" }, sections: [], fileName: "resume.pdf", updatedAt: null }),
      "GET /me/huddle": json({
        appointmentId: 40,
        startsAt: new Date().toISOString(),
        endsAt: new Date().toISOString(),
        you: { id: 1, name: "Bill Hudlow", initials: "BH", role: "ADVISOR", character: null, joined: true },
        with: { id: 5, name: "Morgan Thibodaux", initials: "MT", role: "STUDENT", character: null, joined: false },
      }),
    });
    await renderApp({ session: ADVISOR, url: "/resumes/3" });
    await screen.findByText("Waiting for Morgan");

    // Act
    await wait(FIRST_PROBE_MS + 10);

    // Assert: drawn after the huddle, so it lies over it, pinned to the top
    const order = [];
    const walk = (node) => {
      if (!node || typeof node === "string") return;
      if (node.props?.testID === "huddle") order.push("huddle");
      if (node.props?.accessibilityRole === "alert") order.push("notice");
      node.children?.forEach(walk);
    };
    walk(screen.container);
    expect(screen.getByRole("alert")).toHaveTextContent(/could not be reached/);
    expect(order).toEqual(["huddle", "notice"]);
    expect(screen.getByRole("alert").parent).toHaveStyle({ position: "absolute", top: 0 });
  });
});
