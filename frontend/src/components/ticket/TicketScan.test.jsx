import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { SCAN_DONE, SCAN_LABELS, SCAN_STAGES, TicketScan, useScanClock } from "./TicketScan";
import { PEEP_IDS } from "@/components/character/palette";

const PROPS = {
  firstName: "Ada",
  name: "Ada Test",
  program: "Economics · May 2028",
  major: "Economics",
  character: { peepId: PEEP_IDS[0], skin: null, clothes: null },
  path: "Software Engineer",
  transcript: "10 credits · GPA 4.00",
  onContinue: () => {},
};

/** Shows the clock's stage, so its timing can be read off the page. */
function Clock({ running = true, still = false }) {
  return <p data-testid="stage">{useScanClock(running, still)}</p>;
}

async function advance(ms) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useScanClock", () => {
  afterEach(() => vi.useRealTimers());

  test("runs the four stages on scan2's timings, then is done at 6.3 s", async () => {
    // Arrange
    vi.useFakeTimers();
    render(<Clock />);
    const stage = () => screen.getByTestId("stage").textContent;
    expect(stage()).toBe("-1");

    // Act + Assert: each stage starts when Option 2's does
    await advance(SCAN_STAGES[0][0] - 1);
    expect(stage()).toBe("-1");
    await advance(1);
    expect(stage()).toBe("0");
    await advance(SCAN_STAGES[1][0] - SCAN_STAGES[0][0]);
    expect(stage()).toBe("1");
    await advance(SCAN_STAGES[3][0] - SCAN_STAGES[1][0]);
    expect(stage()).toBe("3");
    await advance(SCAN_DONE - SCAN_STAGES[3][0] - 1);
    expect(stage()).toBe("3");
    await advance(1);
    expect(stage()).toBe("4");
    expect(SCAN_STAGES).toEqual([
      [500, 2000],
      [2000, 3500],
      [3500, 5000],
      [5000, 6300],
    ]);
  });

  test("under Reduce Motion it is done at once", () => {
    // Arrange + Act
    render(<Clock still />);

    // Assert
    expect(screen.getByTestId("stage")).toHaveTextContent("4");
  });

  test("does not start until it is running", async () => {
    // Arrange
    vi.useFakeTimers();
    const { rerender } = render(<Clock running={false} />);
    await advance(SCAN_DONE);
    expect(screen.getByTestId("stage")).toHaveTextContent("-1");

    // Act
    rerender(<Clock running />);
    await advance(SCAN_STAGES[0][0]);

    // Assert
    expect(screen.getByTestId("stage")).toHaveTextContent("0");
  });
});

describe("TicketScan", () => {
  test("while scanning: Building your ticket, Hold still, the student's own character on the Student ID card", () => {
    // Arrange + Act
    render(<TicketScan {...PROPS} stage={0} />);

    // Assert
    expect(screen.getByText("Building your ticket")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hold still, Ada." })).toBeInTheDocument();
    expect(screen.getByText("This takes a moment.")).toBeInTheDocument();
    const card = screen.getByTestId("ticket-front");
    expect(within(card).getByTestId("character-figure")).toBeInTheDocument();
    expect(within(card).getByText("Ada Test")).toBeInTheDocument();
    expect(within(card).getByText("Economics · May 2028")).toBeInTheDocument();
    expect(screen.getByText(/Streetcar reads only what you opted in to share/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue to my path" })).not.toBeInTheDocument();
    expect(SCAN_LABELS).toEqual([
      "Reading your transcript",
      "Matching cohort outcomes",
      "Scanning alumni graph",
      "Printing your ticket",
    ]);
  });

  test("the card's fields fill in as their stages run", () => {
    // Arrange
    const { rerender } = render(<TicketScan {...PROPS} stage={0} />);
    const card = () => screen.getByTestId("ticket-front");
    expect(within(card()).getByText("10 credits · GPA 4.00")).toBeInTheDocument();
    expect(within(card()).queryByText("Compared with past cohorts")).not.toBeInTheDocument();

    // Act
    rerender(<TicketScan {...PROPS} stage={2} />);

    // Assert
    expect(within(card()).getByText("Compared with past cohorts")).toBeInTheDocument();
    expect(within(card()).getByText("Compared with Tulane alumni paths")).toBeInTheDocument();
    // stage lines say what the step does, never sample figures shown as the student's own
    expect(card().textContent).not.toMatch(/Freeman '24|73% placed|1,204|38 in IB/);
    expect(within(card()).queryByText("Software Engineer")).not.toBeInTheDocument();
  });

  test("once done the card flips to the strongest path and Continue to my path is offered", () => {
    // Arrange
    const onContinue = vi.fn();
    const { rerender } = render(<TicketScan {...PROPS} stage={3} onContinue={onContinue} />);

    // Act
    rerender(<TicketScan {...PROPS} stage={4} onContinue={onContinue} />);
    fireEvent.click(screen.getByRole("button", { name: "Continue to my path" }));

    // Assert
    expect(screen.getByText("Your ticket is ready")).toBeInTheDocument();
    expect(screen.getByText("Ada, your strongest path is")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Software Engineer." })).toBeInTheDocument();
    const back = screen.getByTestId("ticket-back");
    expect(within(back).getByText("Ada Test · Economics")).toBeInTheDocument();
    const pills = within(within(back).getByRole("list", { name: "Signals" })).getAllByRole("listitem");
    // only signals built from the student's own record: no sample cohort or alumni figures
    expect(pills.map((pill) => pill.textContent)).toEqual(["10 credits", "GPA 4.00"]);
    expect(within(back).queryByText(/Freeman|alumni|38 in IB|signals weighted/)).not.toBeInTheDocument();
    expect(screen.getByTestId("ticket-flip")).toHaveAttribute("data-flipped", "true");
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  test("with no transcript read the ticket back carries no signals at all", () => {
    // Arrange + Act
    render(<TicketScan {...PROPS} transcript="" stage={4} />);

    // Assert
    const back = screen.getByTestId("ticket-back");
    expect(within(back).getByText("Software Engineer")).toBeInTheDocument();
    expect(within(back).queryByRole("list", { name: "Signals" })).not.toBeInTheDocument();
  });

  test("under Reduce Motion the finished ticket stands still: no sheen passes", () => {
    // Arrange + Act
    render(<TicketScan {...PROPS} stage={4} still />);

    // Assert
    expect(screen.getByText("Your ticket is ready")).toBeInTheDocument();
    expect(screen.getByTestId("ticket-flip")).toHaveAttribute("data-flipped", "true");
    expect(screen.queryByTestId("ticket-sheen")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to my path" })).toBeEnabled();
  });

  test("a sheen passes over the card while a stage runs", () => {
    // Arrange + Act
    render(<TicketScan {...PROPS} stage={1} />);

    // Assert
    expect(screen.getByTestId("ticket-sheen")).toBeInTheDocument();
    expect(screen.getByTestId("ticket-flip")).toHaveAttribute("data-flipped", "false");
  });

  test("while opening the path the button says so and cannot be pressed twice", () => {
    // Arrange + Act
    render(<TicketScan {...PROPS} stage={4} pending />);

    // Assert
    expect(screen.getByRole("button", { name: "Opening your path" })).toBeDisabled();
  });

  test("names the ticket only, never the old word for it", () => {
    // Arrange + Act
    const { container } = render(<TicketScan {...PROPS} stage={4} />);

    // Assert
    expect(container.textContent).not.toMatch(/fingerprint/i);
  });
});
