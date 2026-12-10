import { AccessibilityInfo, StyleSheet } from "react-native";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { TicketBack, TicketCard, classLine } from "../components/ticket/TicketCard";
import { SCAN_DONE, SCAN_LABELS, SCAN_STAGES, TicketScan } from "../components/ticket/TicketScan";
import { transcriptLine } from "../lib/ticket";
import { backToRealTimers } from "../testing/renderApp";

/* the Streetcar ticket (Task 8, Option B): the pass card, its back, and the pastel scan that prints it */

/* the backdrop is decoration, hidden from screen readers, so it is looked for among hidden elements */
const HIDDEN = { includeHiddenElements: true };
const SAVED = { peepId: 23, skin: "#cf9a7a", clothes: "#c9cff5" };
/* invented records only */
const course = (code, grade, credits = 3, status = "COMPLETED") => ({ code, title: `${code} title`, term: "2025 Spring", grade, credits, status });
const RECORD = [course("FINE 3010", "A"), course("ACCN 2010", "B"), course("CMPS 2200", null, 4, "IN_PROGRESS")];

afterEach(async () => {
  await backToRealTimers();
  jest.restoreAllMocks();
});

describe("the class line", () => {
  test("is Class of a year or a graduation term, and a standing as it is", () => {
    // Arrange
    const values = ["2027", "May 2027", "Junior"];

    // Act
    const lines = values.map(classLine);

    // Assert
    expect(lines).toEqual(["Class of 2027", "Class of May 2027", "Junior"]);
  });
});

describe("the transcript line", () => {
  test("is the earned credits, then the GPA over the courses to two places", () => {
    // Arrange
    const courses = RECORD;

    // Act
    const line = transcriptLine(courses, { gpa: 2.1 });

    // Assert
    expect(line).toBe("6 credits · GPA 3.50");
  });

  test("falls back to the student's GPA when no course is graded, and leaves out what is missing", () => {
    // Arrange
    const ungraded = [course("TIDE 1010", "S", 1)];

    // Act
    const lines = [
      transcriptLine(ungraded, { gpa: 3.876 }),
      transcriptLine([], { gpa: 3.876 }),
      transcriptLine(null, null),
      transcriptLine(ungraded, {}),
    ];

    // Assert
    expect(lines).toEqual(["1 credit · GPA 3.88", "GPA 3.88", "", "1 credit"]);
  });
});

describe("the pass card", () => {
  const rows = [
    { label: "Transcript", value: "34 credits · GPA 3.88" },
    { label: "Path", value: "Investment Banker · 82%" },
  ];

  test("prints STUDENT, the portrait beside the name, the program with its class, and each row across the card", async () => {
    // Act
    await render(
      <TicketCard name="Morgan Lee" program="Finance + Computer Science" classOf="May 2027" character={SAVED} rows={rows} />,
    );

    // Assert
    expect(screen.getByText("Student")).toBeOnTheScreen();
    expect(screen.getByText("Morgan Lee")).toBeOnTheScreen();
    expect(screen.getByText("Finance + Computer Science")).toBeOnTheScreen();
    expect(screen.getByText("Class of May 2027")).toBeOnTheScreen();
    expect(within(screen.getByTestId("ticket-row-Transcript")).getByText("34 credits · GPA 3.88")).toBeOnTheScreen();
    expect(within(screen.getByTestId("ticket-row-Path")).getByText("Investment Banker · 82%")).toBeOnTheScreen();
    expect(screen.getByTestId("ticket-portrait-figure").props.nativeID).toBe("23");
    expect(screen.queryByText(/No\. ?\d/)).toBeNull();
  });

  test("the name and the program shrink to fit instead of breaking a word", async () => {
    // Act
    await render(
      <TicketCard name="Christopher Boudreaux-Fontenot" program="Finance and Business Analytics, BSM" character={SAVED} rows={rows} />,
    );

    // Assert
    for (const id of ["ticket-name", "ticket-program"]) {
      const text = screen.getByTestId(id);
      expect(text.props.numberOfLines).toBe(2);
      expect(text.props.adjustsFontSizeToFit).toBe(true);
      expect(text.props.minimumFontScale).toBe(0.7);
    }
  });

  test("the portrait is a bust at least 96 pt wide and at least 1.12 times as tall", async () => {
    // Act
    await render(<TicketCard name="Morgan Lee" program="Finance" character={SAVED} rows={rows} />);

    // Assert
    const { width, height } = StyleSheet.flatten(screen.getByTestId("ticket-portrait").props.style);
    expect(width).toBeGreaterThanOrEqual(96);
    expect(height).toBeGreaterThanOrEqual(width * 1.12);
  });

  test("with no character the initials stand in", async () => {
    // Act
    await render(<TicketCard name="Morgan Lee" program="Finance" character={null} rows={rows} />);

    // Assert
    expect(screen.getByText("ML")).toBeOnTheScreen();
    expect(screen.queryByTestId("ticket-portrait-figure")).toBeNull();
  });
});

describe("the back of the ticket", () => {
  test("names the strongest path and its match, the name and program on their own lines, and the student's own signals", async () => {
    // Act
    await render(
      <TicketBack
        path="Investment Banker"
        percent={82}
        signals={["34 credits", "GPA 3.88"]}
        name="Christopher Boudreaux-Fontenot"
        program="Finance and Business Analytics, BSM"
      />,
    );

    // Assert
    expect(screen.getByText("Strongest path")).toBeOnTheScreen();
    expect(screen.getByText("Investment Banker")).toBeOnTheScreen();
    expect(screen.getByText("82% match")).toBeOnTheScreen();
    expect(screen.getByTestId("ticket-back-name")).toHaveTextContent("Christopher Boudreaux-Fontenot");
    expect(screen.getByTestId("ticket-back-program")).toHaveTextContent("Finance and Business Analytics, BSM");
    expect(screen.getByText("34 credits")).toBeOnTheScreen();
    expect(screen.getByText("GPA 3.88")).toBeOnTheScreen();
  });

  test("leaves out the match when it is unknown, and the signals when there are none", async () => {
    // Act
    await render(<TicketBack path="Investment Banker" percent={null} signals={[]} name="Morgan Lee" program="Finance" />);

    // Assert
    expect(screen.queryByText(/% match/)).toBeNull();
    expect(screen.queryByLabelText("Signals")).toBeNull();
  });
});

/** The scan for Morgan, as the onboarding opens it. */
async function renderScan(onContinue = jest.fn()) {
  await render(
    <TicketScan
      name="Morgan Lee"
      program="Finance + Computer Science"
      classOf="May 2027"
      character={SAVED}
      transcriptLine="6 credits · GPA 3.50"
      path="Investment Banker"
      percent={82}
      onContinue={onContinue}
    />,
  );
  /* Reduce Motion read */
  await act(async () => {});
  return onContinue;
}

async function advanceTo(ms, from) {
  await act(async () => jest.advanceTimersByTime(ms - from));
}

describe("the ticket scan", () => {
  test("the stages, the timings and the heading are as specified", () => {
    // Assert
    expect(SCAN_STAGES).toEqual([[500, 2000], [2000, 3500], [3500, 5000], [5000, 6300]]);
    expect(SCAN_DONE).toBe(6300);
    expect(SCAN_LABELS).toEqual(["Reading your transcript", "Matching cohort outcomes", "Scanning alumni graph", "Printing your ticket"]);
  });

  test("under Reduce Motion the finished ticket stands at once, pastel, inside ALL ABOARD", async () => {
    // Act
    await renderScan();

    // Assert
    expect(screen.getByTestId("pastel-background", HIDDEN)).toBeOnTheScreen();
    expect(screen.getByText("ABOARD.")).toBeOnTheScreen();
    expect(screen.getByText("Your ticket is ready")).toBeOnTheScreen();
    expect(screen.getByText("Morgan, your strongest path is")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Investment Banker." })).toBeOnTheScreen();
    expect(screen.getByTestId("ticket-back")).toBeOnTheScreen();
    SCAN_LABELS.forEach((label) => expect(screen.getByLabelText(new RegExp(`^${label}, done`))).toBeOnTheScreen());
    for (const [n, name] of [[1, "Profile"], [2, "Transcript"], [3, "Ticket"]]) {
      expect(screen.getByLabelText(`Step ${n}: ${name}`).props.accessibilityState).toMatchObject({ checked: true });
    }
    expect(screen.getByRole("button", { name: "Continue to my path" })).toBeOnTheScreen();
  });

  test("with motion, the card prints the student, fills as the four stages tick, then flips to the path at 6300 ms", async () => {
    // Arrange
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);

    // Act
    await renderScan();

    // Assert: building, the card printing the student's own character
    expect(screen.getByTestId("pastel-background", HIDDEN)).toBeOnTheScreen();
    expect(screen.getByText("Building your ticket")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Hold still, Morgan." })).toBeOnTheScreen();
    expect(screen.getByText("This takes a moment.")).toBeOnTheScreen();
    expect(screen.getByTestId("ticket-portrait-figure").props.nativeID).toBe("23");
    expect(screen.getByLabelText("Step 3: Ticket").props.accessibilityState).toEqual({ selected: true, checked: false });
    expect(screen.queryByRole("button", { name: "Continue to my path" })).toBeNull();

    // Act
    await advanceTo(600, 0);

    // Assert: the first stage reads
    expect(screen.getByLabelText("Reading your transcript, now")).toBeOnTheScreen();
    expect(within(screen.getByTestId("ticket-row-Transcript")).queryByText("6 credits · GPA 3.50")).toBeNull();

    // Act
    await advanceTo(2100, 600);

    // Assert: its line is the student's own record, the rest show no sample detail
    expect(screen.getByLabelText("Reading your transcript, done. 6 credits · GPA 3.50")).toBeOnTheScreen();
    expect(within(screen.getByTestId("ticket-row-Transcript")).getByText("6 credits · GPA 3.50")).toBeOnTheScreen();
    expect(screen.getByLabelText("Matching cohort outcomes, now")).toBeOnTheScreen();
    expect(screen.queryByText(/Freeman|1,204|73%|placed/)).toBeNull();
    expect(screen.getByTestId("pastel-background", HIDDEN)).toBeOnTheScreen();

    // Act
    await advanceTo(6200, 2100);

    // Assert: still printing
    expect(screen.getByLabelText("Printing your ticket, now")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Continue to my path" })).toBeNull();

    // Act
    await advanceTo(SCAN_DONE, 6200);
    await advanceTo(SCAN_DONE + 1000, SCAN_DONE);

    // Assert: the ticket is ready and flipped
    expect(screen.getByTestId("pastel-background", HIDDEN)).toBeOnTheScreen();
    expect(screen.getByText("Your ticket is ready")).toBeOnTheScreen();
    expect(screen.getByTestId("ticket-back")).toBeOnTheScreen();
    expect(screen.getByText("82% match")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continue to my path" })).toBeOnTheScreen();
  });

  test("Continue to my path calls onContinue once", async () => {
    // Arrange
    const onContinue = await renderScan();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Continue to my path" }));

    // Assert
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
