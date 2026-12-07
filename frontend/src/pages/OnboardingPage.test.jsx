import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { OnboardingPage } from "./OnboardingPage";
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

vi.mock("@/services/api");
vi.mock("@/services/studentService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { profileId: "s1", displayName: "Morgan Avery" },
    finishOnboarding,
  }),
}));
vi.mock("react-router-dom", () => ({ useNavigate: () => navigate }));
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
const STAGE_MS = 850;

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

/** From the profile form: on to the upload step, agree, choose a PDF, and save every course read. */
async function uploadAndSave() {
  fireEvent.click(screen.getByRole("button", { name: "Next: upload your transcript" }));
  fireEvent.click(screen.getByRole("checkbox", { name: /I authorize Streetcar to read my unofficial transcript/ }));
  fireEvent.change(screen.getByLabelText("Choose your transcript PDF"), {
    target: { files: [new File(["%PDF-1.7"], "transcript.pdf", { type: "application/pdf" })] },
  });
  await advance(0);
  fireEvent.click(screen.getByRole("button", { name: "Save 3 courses" }));
  await advance(0);
}

describe("OnboardingPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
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
    expect(screen.queryByText(/Splash Card/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No data leaves Tulane systems/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next: upload your transcript" })).toBeInTheDocument();
    expect(fetchStudent).toHaveBeenCalledWith("s1");
  });

  test("the profile form leads to the upload step, whose picker waits for consent", async () => {
    // Arrange
    render(<OnboardingPage />);
    await screen.findByRole("heading", { name: "Load your student profile" });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next: upload your transcript" }));

    // Assert
    expect(screen.getByRole("heading", { name: "Show us your ticket." })).toBeInTheDocument();
    expect(screen.getByLabelText("Choose your transcript PDF")).toBeDisabled();
    expect(readTranscript).not.toHaveBeenCalled();
  });

  test("Dawn does not come in while onboarding is under way", async () => {
    // Arrange
    render(<OnboardingPage />);
    await screen.findByRole("heading", { name: "Load your student profile" });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next: upload your transcript" }));

    // Assert
    expect(screen.getByRole("heading", { name: "Show us your ticket." })).toBeInTheDocument();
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
  });

  test("once every saved row has streamed in, under its term, the credits are totalled and the scan unlocks", async () => {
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
    expect(screen.getByRole("button", { name: "Build my fingerprint" })).toBeEnabled();
  });

  test("building the fingerprint runs every scan stage, then reveals the path", async () => {
    // Arrange
    await renderSettled();
    await uploadAndSave();
    await tick(ROW_MS, SAVED.length);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Build my fingerprint" }));
    await tick(STAGE_MS, 4);

    // Assert
    expect(screen.getByText("Fingerprint complete")).toBeInTheDocument();
    expect(screen.getByText("Reading your transcript")).toBeInTheDocument();
    expect(screen.getByText("10 credits · GPA 4.00")).toBeInTheDocument();
    expect(screen.getByText("Investment Banker")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to my path" })).toBeInTheDocument();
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
    fireEvent.click(screen.getByRole("button", { name: "Build my fingerprint" }));
    await tick(STAGE_MS, 4);

    // Assert
    expect(fetchGoal).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Software Engineer")).toBeInTheDocument();
    expect(screen.queryByText("Investment Banker")).not.toBeInTheDocument();
  });

  test("the scan is still running one stage short of the end", async () => {
    // Arrange
    await renderSettled();
    await uploadAndSave();
    await tick(ROW_MS, SAVED.length);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Build my fingerprint" }));
    await tick(STAGE_MS, 3);

    // Assert
    expect(screen.getByText("Building your fingerprint")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue to my path" })).not.toBeInTheDocument();
  });

  test("moving on to the upload saves the major, graduation, goal and focus to the account", async () => {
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
    fireEvent.change(screen.getByPlaceholderText(/NYC only/), { target: { value: "  NYC only " } });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next: upload your transcript" }));

    // Assert
    expect(saveOnboarding).toHaveBeenCalledTimes(1);
    expect(saveOnboarding).toHaveBeenCalledWith({
      major: "Economics",
      expectedGraduation: "May 2028",
      careerGoal: "Private Equity",
      focus: "NYC only",
    });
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
      focus: null,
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
    expect(screen.getByDisplayValue("New Orleans only")).toBeInTheDocument();
  });
});
