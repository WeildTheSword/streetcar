import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { OnboardingPage } from "./OnboardingPage";
import { PEEP_IDS } from "@/components/character/palette";
import { SCAN_DONE, SCAN_STAGES } from "@/components/ticket/TicketScan";
import { fetchStudent } from "@/services/api";
import {
  fetchGoal,
  fetchOnboarding,
  readTranscript,
  saveCompletedCourses,
  saveOnboarding,
} from "@/services/studentService";

const navigate = vi.fn();
const finishOnboarding = vi.fn();
/* the address's query, whether the student has onboarded before, and Reduce Motion, per test */
const route = vi.hoisted(() => ({ search: "", onboarded: false, still: false }));
const CHARACTER = vi.hoisted(() => ({ peepId: null, skin: "#e3b394", clothes: "#bfe8cf" }));

vi.mock("@/services/api");
vi.mock("@/services/studentService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { profileId: "s1", displayName: "Morgan Avery", onboarded: route.onboarded },
    finishOnboarding,
  }),
}));
vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => CHARACTER }));
vi.mock("react-router-dom", () => ({
  useNavigate: () => navigate,
  useSearchParams: () => [new URLSearchParams(route.search)],
}));
vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal()),
  useReducedMotion: () => route.still,
}));
// The walkthrough overlay is its own component with its own timers; it is not under test here.

/* the fixture profile still carries a fixture transcript: the onboarding must not show it */
const STUDENT = {
  name: "Morgan Avery",
  targetRole: "Investment Banker",
  transcript: [{ term: "Fall 2020", code: "FIXT 1000", title: "Fixture course", credits: 3, grade: "A" }],
};

const course = (code, title, term, credits) => ({ code, title, term, grade: "A", credits, status: "COMPLETED" });
/* what the stubbed reader "read" from the uploaded PDF, and what the save kept */
const READ = [
  course("ACCN 2010", "Financial Accounting", "Fall 2023", 3),
  course("CMPS 1500", "Intro to Computer Science", "Fall 2023", 4),
  course("FINE 3010", "Financial Management", "Spring 2024", 3),
];
const SAVED = READ.map((c) => ({ ...c, inCatalogue: true }));

const ROW_MS = 130;

/** Advance fake time inside act so React flushes each timer-driven update. */
async function advance(ms) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/**
 * Advance one timer tick at a time. Each reveal step schedules the next one from an
 * effect, and React only flushes effects when act() exits, so one long advance would
 * fire just the first tick.
 */
async function tick(ms, times) {
  for (let i = 0; i < times; i += 1) {
    await advance(ms);
  }
}

/** Render on fake timers and let the fetched student settle into state. */
async function renderSettled() {
  vi.useFakeTimers();
  render(<OnboardingPage />);
  await advance(0);
}

/** On the upload step: agree, choose a PDF, and save every course read. */
async function chooseAndSave() {
  fireEvent.click(screen.getByRole("checkbox", { name: /I authorize Streetcar to read my unofficial transcript/ }));
  fireEvent.change(screen.getByLabelText("Choose your transcript PDF"), {
    target: { files: [new File(["%PDF-1.7"], "transcript.pdf", { type: "application/pdf" })] },
  });
  await advance(0);
  fireEvent.click(screen.getByRole("button", { name: "Save 3 courses" }));
  await advance(0);
}

/** From the profile form: on to the upload step, then agree, choose a PDF, and save every course read. */
async function uploadAndSave() {
  fireEvent.click(screen.getByRole("button", { name: "Next: upload your transcript" }));
  await chooseAndSave();
}

/** Through the profile and the transcript to the transcript as read, every row streamed in. */
async function toTranscriptRead() {
  await renderSettled();
  await uploadAndSave();
  await tick(ROW_MS, SAVED.length);
}

const walkLines = () => within(screen.getByRole("list", { name: "What to do" })).getAllByRole("listitem");

describe("OnboardingPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    route.search = "";
    route.onboarded = false;
    route.still = false;
    CHARACTER.peepId = PEEP_IDS[0];
    fetchStudent.mockResolvedValue(STUDENT);
    fetchOnboarding.mockResolvedValue(null);
    saveOnboarding.mockResolvedValue({});
    readTranscript.mockResolvedValue({ courses: READ, terms: [] });
    saveCompletedCourses.mockResolvedValue(SAVED);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("renders the profile step with no Splash Card field and the button on to the upload", async () => {
    // Arrange
    render(<OnboardingPage />);

    // Act: nothing to act on; this checks what rendered

    // Assert
    expect(
      await screen.findByRole("heading", { name: "Load your student profile" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/issue your Streetcar ticket/)).toBeInTheDocument();
    expect(screen.queryByText(/Splash Card/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No data leaves Tulane systems/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next: upload your transcript" })).toBeInTheDocument();
    expect(fetchStudent).toHaveBeenCalledWith("s1");
  });

  test("step one is major, expected graduation, goal and Next: the weigh field and its walk line are gone", async () => {
    // Arrange
    render(<OnboardingPage />);

    // Act
    await screen.findByRole("heading", { name: "Load your student profile" });

    // Assert
    expect(screen.getByDisplayValue("Finance + Computer Science")).toBeInTheDocument();
    expect(screen.getByDisplayValue("May 2027")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Investment Banking")).toBeInTheDocument();
    expect(screen.queryByText(/Anything Streetcar should weigh/)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/NYC only/)).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(walkLines().map((line) => line.textContent)).toEqual([
      "1Choose your major and when you graduate.",
      "2Pick where you want to end up.",
      "3Press Next to upload your unofficial transcript.",
    ]);
  });

  test("the profile form leads to the upload step, whose picker waits for consent", async () => {
    // Arrange
    render(<OnboardingPage />);
    await screen.findByRole("heading", { name: "Load your student profile" });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next: upload your transcript" }));

    // Assert
    expect(screen.getByRole("heading", { name: "Show us your transcript." })).toBeInTheDocument();
    expect(screen.getByLabelText("Choose your transcript PDF")).toBeDisabled();
    expect(screen.getByRole("button", { name: "What is FERPA?" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem")[2]).toHaveTextContent("Ticket");
    expect(readTranscript).not.toHaveBeenCalled();
  });

  test("Dawn does not come in while onboarding is under way", async () => {
    // Arrange
    render(<OnboardingPage />);
    await screen.findByRole("heading", { name: "Load your student profile" });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next: upload your transcript" }));

    // Assert
    expect(screen.getByRole("heading", { name: "Show us your transcript." })).toBeInTheDocument();
    expect(screen.queryByTestId("dawn-guide")).not.toBeInTheDocument();
    expect(screen.queryByText("Hi, I'm Dawn.")).not.toBeInTheDocument();
  });

  test("saving the checked courses streams the first saved row in and keeps the scan locked", async () => {
    // Arrange
    await renderSettled();

    // Act
    await uploadAndSave();
    await advance(ROW_MS);

    // Assert
    expect(saveCompletedCourses).toHaveBeenCalledWith(READ);
    // newest term first: Spring 2024 before Fall 2023
    expect(screen.getByRole("heading", { name: "Spring 2024" })).toBeInTheDocument();
    expect(screen.getByText("FINE 3010")).toBeInTheDocument();
    expect(screen.queryByText("ACCN 2010")).not.toBeInTheDocument();
    expect(screen.getByText("Reading your record…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reading your record" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Issue my ticket" })).not.toBeInTheDocument();
  });

  test("once every saved row has streamed in, under its term, the credits are totalled and Issue my ticket unlocks", async () => {
    // Arrange
    await renderSettled();

    // Act
    await uploadAndSave();
    await tick(ROW_MS, SAVED.length);

    // Assert
    expect(screen.getByText("ACCN 2010")).toBeInTheDocument();
    expect(screen.getByText("CMPS 1500")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Fall 2023" })).toBeInTheDocument();
    expect(screen.getByText("Cumulative: 10 credits · GPA 4.000")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.queryByText("FIXT 1000")).not.toBeInTheDocument();
    expect(screen.queryByText("Reading your record…")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Issue my ticket" })).toBeEnabled();
    expect(screen.getByText("You control what is shared. Nothing is read until you agree.")).toBeInTheDocument();
    expect(screen.queryByText(/Revoke access any time/)).not.toBeInTheDocument();
    expect(screen.getByText("Once your ticket is issued, this stays current on its own.")).toBeInTheDocument();
    expect(screen.getByText("Your record is compared with the paths Tulane alumni took and where Freeman graduates were placed.")).toBeInTheDocument();
    expect(screen.queryByText(/1,204/)).not.toBeInTheDocument();
    expect(screen.queryByText(/fingerprint/i)).not.toBeInTheDocument();
  });

  test("Issue my ticket scans the student's own character on the Student ID card, in the pastel ALL ABOARD frame", async () => {
    // Arrange
    await toTranscriptRead();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Issue my ticket" }));
    await advance(0);

    // Assert
    expect(screen.getByText("ALL")).toBeInTheDocument();
    expect(screen.getByText("ABOARD.")).toBeInTheDocument();
    expect(document.querySelector(".pastel-backdrop")).toBeInTheDocument();
    expect(document.querySelector(".bg-ink.min-h-screen")).not.toBeInTheDocument();
    expect(screen.getByText("Building your ticket")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hold still, Morgan." })).toBeInTheDocument();
    const card = screen.getByTestId("ticket-front");
    expect(within(card).getByTestId("character-figure")).toBeInTheDocument();
    expect(within(card).getByText("Morgan Avery")).toBeInTheDocument();
    expect(within(card).getByText("Finance + Computer Science · May 2027")).toBeInTheDocument();
    const tabs = within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem");
    expect(tabs[2]).toHaveAttribute("aria-current", "step");
    expect(screen.getByText("NO. 0003")).toBeInTheDocument();
  });

  test("the scan's stages run on the left walk through, on Option 2's timings", async () => {
    // Arrange
    await toTranscriptRead();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Issue my ticket" }));
    await advance(SCAN_STAGES[1][0]);

    // Assert
    const lines = walkLines();
    expect(lines).toHaveLength(4);
    expect(lines[1]).toHaveTextContent("Matching cohort outcomes");
    expect(lines[2]).toHaveTextContent("Scanning alumni graph");
    expect(lines[3]).toHaveTextContent("Printing your ticket");
    expect(lines[0]).toHaveTextContent("Reading your transcript (done)");
    expect(lines[0]).toHaveTextContent("10 credits · GPA 4.00");
    expect(lines[1]).toHaveAttribute("aria-current", "step");
    expect(lines[1]).toHaveTextContent("Compared with past cohorts");
    expect(lines[2]).not.toHaveTextContent("Compared with Tulane alumni paths");
    expect(document.body.textContent).not.toMatch(/Freeman '24|73% placed|1,204|38 in IB/);
    expect(screen.getByText("Building your ticket")).toBeInTheDocument();
  });

  test("the scan is still running a moment short of the end", async () => {
    // Arrange
    await toTranscriptRead();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Issue my ticket" }));
    await advance(SCAN_DONE - 1);

    // Assert
    expect(screen.getByText("Building your ticket")).toBeInTheDocument();
    expect(walkLines()[3]).toHaveAttribute("aria-current", "step");
    expect(screen.queryByRole("button", { name: "Continue to my path" })).not.toBeInTheDocument();
  });

  test("once every stage has run the card flips to the strongest path: Your ticket is ready", async () => {
    // Arrange
    await toTranscriptRead();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Issue my ticket" }));
    await advance(SCAN_DONE);

    // Assert
    expect(screen.getByText("Your ticket is ready")).toBeInTheDocument();
    expect(screen.getByText("Morgan, your strongest path is")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Investment Banker." })).toBeInTheDocument();
    expect(screen.getByTestId("ticket-flip")).toHaveAttribute("data-flipped", "true");
    expect(walkLines().every((line) => line.textContent.includes("(done)"))).toBe(true);
    expect(walkLines()[3]).toHaveTextContent("Signals weighted");
    expect(within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem")[2]).toHaveTextContent(
      "Ticket (done)",
    );
    expect(screen.getByRole("button", { name: "Continue to my path" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/fingerprint/i);
  });

  test("under Reduce Motion Issue my ticket shows the finished ticket at once, standing still", async () => {
    // Arrange
    route.still = true;
    await toTranscriptRead();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Issue my ticket" }));
    await advance(0);

    // Assert
    expect(screen.getByText("Your ticket is ready")).toBeInTheDocument();
    expect(screen.getByTestId("ticket-flip")).toHaveAttribute("data-flipped", "true");
    expect(screen.queryByTestId("ticket-sheen")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to my path" })).toBeInTheDocument();
  });

  test("Continue to my path finishes onboarding and goes to /student", async () => {
    // Arrange
    finishOnboarding.mockResolvedValue(undefined);
    await toTranscriptRead();
    fireEvent.click(screen.getByRole("button", { name: "Issue my ticket" }));
    await advance(SCAN_DONE);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Continue to my path" }));
    await advance(0);

    // Assert
    expect(finishOnboarding).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/student", { replace: true });
  });

  test("the path revealed is the goal's role, which the career goal set (SCRUM-173)", async () => {
    // Arrange
    fetchGoal.mockResolvedValue({ targetRole: "Software Engineer", targetCompany: null });
    await renderSettled();
    fireEvent.change(screen.getByDisplayValue("Investment Banking"), {
      target: { value: "Software Engineering" },
    });
    await uploadAndSave();
    await tick(ROW_MS, SAVED.length);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Issue my ticket" }));
    await advance(SCAN_DONE);

    // Assert
    expect(fetchGoal).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { name: "Software Engineer." })).toBeInTheDocument();
    expect(screen.queryByText("Investment Banker")).not.toBeInTheDocument();
  });

  test("moving on to the upload saves the major, graduation and goal to the account, and no focus", async () => {
    // Arrange
    render(<OnboardingPage />);
    await screen.findByRole("heading", { name: "Load your student profile" });
    fireEvent.change(screen.getByDisplayValue("Finance + Computer Science"), {
      target: { value: "Economics" },
    });
    fireEvent.change(screen.getByDisplayValue("May 2027"), { target: { value: "May 2028" } });
    fireEvent.change(screen.getByDisplayValue("Investment Banking"), {
      target: { value: "Private Equity" },
    });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next: upload your transcript" }));

    // Assert
    expect(saveOnboarding).toHaveBeenCalledTimes(1);
    expect(saveOnboarding).toHaveBeenCalledWith({
      major: "Economics",
      expectedGraduation: "May 2028",
      careerGoal: "Private Equity",
    });
    expect(saveOnboarding.mock.calls[0][0]).not.toHaveProperty("focus");
  });

  test("a save that fails is tried once more and the transcript still streams in", async () => {
    // Arrange
    saveOnboarding.mockRejectedValue(new Error("Unable to reach the server."));
    await renderSettled();

    // Act
    await uploadAndSave();
    await advance(ROW_MS);

    // Assert
    expect(saveOnboarding).toHaveBeenCalledTimes(2);
    expect(saveOnboarding.mock.calls[0][0]).toEqual({
      major: "Finance + Computer Science",
      expectedGraduation: "May 2027",
      careerGoal: "Investment Banking",
    });
    expect(screen.getByText("FINE 3010")).toBeInTheDocument();
    expect(screen.queryByText("Unable to reach the server.")).not.toBeInTheDocument();
  });

  test("a student coming back finds the form filled with what they saved, typed answers included", async () => {
    // Arrange
    fetchOnboarding.mockResolvedValue({
      major: "Linguistics",
      expectedGraduation: "December 2029",
      careerGoal: "Still exploring",
      focus: "New Orleans only",
    });

    // Act
    render(<OnboardingPage />);

    // Assert
    await waitFor(() => expect(screen.getByDisplayValue("Linguistics")).toBeInTheDocument());
    expect(screen.getByDisplayValue("December 2029")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Still exploring")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("New Orleans only")).not.toBeInTheDocument();
  });

  test("transcript only: an onboarded student opens straight on the transcript, saves, and goes back to return", async () => {
    // Arrange
    route.onboarded = true;
    route.search = `step=transcript&return=${encodeURIComponent("/student/courses?tab=catalogue")}`;
    await renderSettled();
    expect(screen.getByRole("heading", { name: "Show us your transcript." })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Load your student profile" })).not.toBeInTheDocument();

    // Act
    await chooseAndSave();
    await advance(SCAN_DONE);

    // Assert
    expect(readTranscript).toHaveBeenCalledTimes(1);
    expect(saveCompletedCourses).toHaveBeenCalledWith(READ);
    expect(navigate).toHaveBeenCalledWith("/student/courses?tab=catalogue", { replace: true });
    expect(saveOnboarding).not.toHaveBeenCalled();
    expect(finishOnboarding).not.toHaveBeenCalled();
    expect(screen.queryByText("Building your ticket")).not.toBeInTheDocument();
    expect(screen.queryByTestId("ticket-front")).not.toBeInTheDocument();
  });

  test.each([
    ["another site", "https://evil.example/steal"],
    ["a protocol relative address", "//evil.example/steal"],
    ["a backslash trick", "/\\evil.example"],
    ["a path that does not start with /", "student/courses"],
    ["nothing", ""],
    ["a dot segment before //", "/.//evil.example"],
    ["a dot dot segment before //", "/..//evil.example"],
    ["a folder undone before //", "/a/..//evil.example"],
    ["a dot segment before a backslash", "/./\\evil.example"],
  ])("transcript only: a return that is %s goes to /student instead", async (_, back) => {
    // Arrange
    route.onboarded = true;
    route.search = `step=transcript&return=${encodeURIComponent(back)}`;
    await renderSettled();

    // Act
    await chooseAndSave();

    // Assert
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/student", { replace: true });
  });

  test("a student who has not onboarded yet gets the whole onboarding, even asked for the transcript only", async () => {
    // Arrange
    route.onboarded = false;
    route.search = "step=transcript&return=%2Fstudent%2Fcourses";

    // Act
    await renderSettled();

    // Assert
    expect(screen.getByRole("heading", { name: "Load your student profile" })).toBeInTheDocument();
  });
});
