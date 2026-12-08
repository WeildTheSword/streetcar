import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DemoGuide } from "./DemoGuide";
import { Dawn } from "./Dawn";
import { useAuth } from "@/auth/useAuth";
import { eyePair } from "@/lib/dawnEyes";
import { hasSeenTour } from "@/lib/dawnTour";

vi.mock("@/auth/useAuth");

const SAM = { role: "STUDENT", displayName: "Sam Rivers" };
const STEPS = [
  { title: "Your match", target: "hero", body: "Your best match, with the paths beside it." },
  { title: "Your courses", target: "courses", body: "Each course says why it is there." },
];
const OTHER_STEPS = [{ title: "Your record", target: "transcript", body: "The record loads itself." }];
const FOUR_STEPS = ["one", "two", "three", "four"].map((n) => ({ title: `Step ${n}`, body: `The ${n} line.` }));
const FORWARD = eyePair(0, 0, 1);

/** The address the router is on, for the href step. */
function WhereAmI() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

const signedInAs = (session) => useAuth.mockReturnValue({ session });

/* what is drawn for an eye */
const eye = (side) => {
  const node = screen.getByTestId(`dawn-eye-${side}`);
  return {
    width: Number(node.getAttribute("width")),
    height: Number(node.getAttribute("height")),
    at: node.parentElement.getAttribute("transform"),
  };
};

/* animation frames run by hand, `count` at a time, 16 ms apart */
function framesByHand() {
  const queue = [];
  let time = 1000;
  vi.spyOn(performance, "now").mockReturnValue(1000);
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => queue.push(callback));
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  return (count) => {
    for (let i = 0; i < count; i += 1) {
      time += 16;
      queue.splice(0).forEach((callback) => callback(time));
    }
  };
}

const reducedMotion = () =>
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

describe("DemoGuide, led by Dawn", () => {
  beforeEach(() => {
    signedInAs(SAM);
    Element.prototype.scrollIntoView = vi.fn();
    if (!window.matchMedia) window.matchMedia = () => ({ matches: false });
  });
  afterEach(() => {
    localStorage.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test("renders Dawn, two eyes facing forward, introducing herself", () => {
    // Arrange
    reducedMotion();

    // Act
    render(<DemoGuide steps={STEPS} intro />);

    // Assert
    expect(screen.getByRole("img", { name: "Dawn, your guide" })).toBeInTheDocument();
    expect(screen.getByText("Hi, I'm Dawn.")).toBeInTheDocument();
    // Her introduction is not one of the tour's steps, so it is not counted.
    expect(screen.queryByText(/\d of \d/)).not.toBeInTheDocument();
    expect(eye("left")).toMatchObject({ width: FORWARD[0].w, height: FORWARD[0].h });
    expect(eye("right")).toMatchObject({ width: eye("left").width, height: eye("left").height });
  });

  test("an introduction with no target parks clear of the sidebar, so the account menu stays reachable", () => {
    // Arrange
    reducedMotion();
    window.innerWidth = 1280;

    // Act
    render(<DemoGuide steps={STEPS} intro />);

    // Assert
    expect(parseInt(screen.getByTestId("dawn-guide").style.left, 10)).toBeGreaterThanOrEqual(240);
  });

  test("on a narrow screen, where the sidebar is a top bar, the parked card keeps the edge margin", () => {
    // Arrange
    reducedMotion();
    window.innerWidth = 500;

    // Act
    render(<DemoGuide steps={STEPS} intro />);

    // Assert
    expect(screen.getByTestId("dawn-guide").style.left).toBe("24px");
    window.innerWidth = 1024;
  });

  test("Dawn stands outside her speech bubble, which holds only her words", () => {
    // Arrange
    reducedMotion();

    // Act
    render(<DemoGuide steps={STEPS} intro />);

    // Assert
    const bubble = screen.getByTestId("dawn-bubble");
    expect(bubble).toHaveTextContent("Hi, I'm Dawn.");
    expect(bubble).not.toContainElement(screen.getByRole("img", { name: "Dawn, your guide" }));
    expect(screen.getByTestId("dawn-guide")).toContainElement(screen.getByRole("img", { name: "Dawn, your guide" }));
  });

  test("Next moves on to the screen's own steps", () => {
    // Arrange
    reducedMotion();
    render(<DemoGuide steps={STEPS} intro />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Assert
    expect(screen.getByText("Your match")).toBeInTheDocument();
    expect(screen.queryByText("Hi, I'm Dawn.")).not.toBeInTheDocument();
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
  });

  test("once skipped, a walkthrough does not come back for that account, but does for another", () => {
    // Arrange
    reducedMotion();
    const { unmount } = render(<DemoGuide steps={STEPS} />);
    fireEvent.click(screen.getByRole("button", { name: "Skip walkthrough" }));
    unmount();

    // Act
    const again = render(<DemoGuide steps={STEPS} />);
    const skippedAgain = screen.queryByText("Your match");
    again.unmount();
    signedInAs({ role: "STUDENT", displayName: "Riley Boudreaux" });
    render(<DemoGuide steps={STEPS} />);

    // Assert
    expect(skippedAgain).not.toBeInTheDocument();
    expect(screen.getByText("Your match")).toBeInTheDocument();
  });

  test("she introduces herself once per account, then other screens start on their own steps", () => {
    // Arrange
    reducedMotion();
    const { unmount } = render(<DemoGuide steps={STEPS} intro />);
    fireEvent.click(screen.getByRole("button", { name: "Skip walkthrough" }));
    unmount();

    // Act
    render(<DemoGuide steps={OTHER_STEPS} intro />);

    // Assert
    expect(screen.queryByText("Hi, I'm Dawn.")).not.toBeInTheDocument();
    expect(screen.getByText("Your record")).toBeInTheDocument();
    expect(screen.getByText("1 of 1")).toBeInTheDocument();
  });

  test("a step that carries an href sends Next to that address, where its page takes the tour on", () => {
    // Arrange
    reducedMotion();
    const steps = [
      { title: "Your match", target: "hero", body: "Your best match.", href: "/student/courses?tour=2" },
      { title: "Your courses", target: "courses", body: "Each course says why." },
    ];
    render(
      <MemoryRouter initialEntries={["/student"]}>
        <Routes>
          <Route path="/student" element={<DemoGuide steps={steps} />} />
          <Route path="/student/courses" element={<WhereAmI />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Your match")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent("/student/courses?tour=2");
  });

  test("startAt opens the tour at that step, past the introduction, even once the tour was seen", () => {
    // Arrange
    reducedMotion();
    const { unmount } = render(<DemoGuide steps={FOUR_STEPS} intro />);
    fireEvent.click(screen.getByRole("button", { name: "Skip walkthrough" }));
    unmount();

    // Act
    render(<DemoGuide steps={FOUR_STEPS} intro startAt={3} />);

    // Assert
    expect(screen.getByText("Step three")).toBeInTheDocument();
    expect(screen.queryByText("Hi, I'm Dawn.")).not.toBeInTheDocument();
    expect(screen.getByText("3 of 4")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Step four")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Got it" })).toBeInTheDocument();
  });

  test("a page-changing Next after her introduction marks the introduction seen, so the next page does not replay it", () => {
    // Arrange
    reducedMotion();
    const steps = [
      { title: "Your match", target: "hero", body: "Your best match.", href: "/student/courses?tour=2" },
      { title: "Your courses", target: "courses", body: "Each course says why." },
    ];
    render(
      <MemoryRouter initialEntries={["/student"]}>
        <Routes>
          <Route path="/student" element={<DemoGuide steps={steps} intro />} />
          <Route path="/student/courses" element={<WhereAmI />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("1 of 2")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent("/student/courses?tour=2");
    expect(hasSeenTour(SAM, "intro")).toBe(true);
  });

  test("a page-changing Next with no introduction shown leaves the introduction unseen", () => {
    // Arrange
    reducedMotion();
    const steps = [{ title: "Your match", target: "hero", body: "Your best match.", href: "/student/courses?tour=2" }];
    render(
      <MemoryRouter initialEntries={["/student"]}>
        <Routes>
          <Route path="/student" element={<DemoGuide steps={steps} />} />
          <Route path="/student/courses" element={<WhereAmI />} />
        </Routes>
      </MemoryRouter>,
    );

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent("/student/courses?tour=2");
    expect(hasSeenTour(SAM, "intro")).toBe(false);
  });

  test("a page given one step of a longer tour counts it in the whole tour, under the tour's name", () => {
    // Arrange
    reducedMotion();
    const step = [{ title: "Courses ranked by fit", target: "recommended", body: "Best fit first.", href: "/student?tour=3" }];
    render(
      <MemoryRouter initialEntries={["/student/courses"]}>
        <Routes>
          <Route path="/student/courses" element={<DemoGuide steps={step} first={2} total={4} name="hero" startAt={1} />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("2 of 4")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Skip walkthrough" }));

    // Assert
    expect(hasSeenTour(SAM, "hero")).toBe(true);
    expect(hasSeenTour(SAM, "recommended")).toBe(false);
  });

  test("her line types itself out one letter at a time", () => {
    // Arrange
    vi.useFakeTimers();
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 0);
    render(<DemoGuide steps={OTHER_STEPS} />);
    const line = screen.getByText("The record loads itself.");
    expect(line).toHaveClass("text-transparent");

    // Act
    act(() => {
      vi.advanceTimersByTime(5 * 68);
    });
    const partway = line.parentElement.querySelector("[aria-hidden]").textContent;
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    // Assert
    expect(partway.length).toBeGreaterThanOrEqual(5);
    expect("The record loads itself.".startsWith(partway)).toBe(true);
    expect(line).not.toHaveClass("text-transparent");
    expect(line.parentElement.querySelector("[aria-hidden]")).toBeNull();
  });

  test("under reduced motion she holds still and the line is there at once", () => {
    // Arrange
    reducedMotion();
    const frames = vi.spyOn(window, "requestAnimationFrame");

    // Act
    render(<DemoGuide steps={OTHER_STEPS} />);

    // Assert
    expect(frames).not.toHaveBeenCalled();
    expect(screen.getByText("The record loads itself.")).not.toHaveClass("text-transparent");
    expect(eye("left")).toMatchObject({ width: FORWARD[0].w, height: FORWARD[0].h });
  });
});

describe("Dawn's eyes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("run their own script: the pointer, a click or a touch changes nothing", () => {
    // Arrange
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    let run = framesByHand();
    const first = render(<Dawn />);
    run(30);
    const untouched = [eye("left"), eye("right")];
    first.unmount();
    vi.restoreAllMocks();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    run = framesByHand();
    render(<Dawn />);
    const dawn = screen.getByRole("img", { name: "Dawn, your guide" });

    // Act
    run(15);
    fireEvent.pointerMove(document, { clientX: 0, clientY: 0 });
    fireEvent.mouseMove(dawn, { clientX: 900, clientY: 900 });
    fireEvent.click(dawn);
    fireEvent.touchStart(dawn, { touches: [{ clientX: 10, clientY: 10 }] });
    run(15);

    // Assert
    expect(dawn).toHaveStyle({ pointerEvents: "none" });
    expect(untouched[0].at).not.toBe(`translate(${FORWARD[0].cx} ${FORWARD[0].cy}) rotate(${FORWARD[0].tilt})`);
    expect([eye("left"), eye("right")]).toEqual(untouched);
  });

  test("glance toward what she is talking about", () => {
    // Arrange
    const run = framesByHand();
    render(<Dawn toward={{ x: 1, y: 0 }} />);

    // Act
    run(60);

    // Assert
    const { at } = eye("left");
    const x = Number(at.match(/translate\(([-\d.]+)/)[1]);
    expect(x).toBeGreaterThan(FORWARD[0].cx);
    expect(within(document.body).getAllByTestId(/dawn-eye/)).toHaveLength(2);
  });
});
