import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { RecordPhase } from "./RecordPhase";
import { readTranscript, saveCompletedCourses } from "@/services/studentService";

vi.mock("@/services/studentService", async (importOriginal) => ({
  ...(await importOriginal()),
  readTranscript: vi.fn(),
  saveCompletedCourses: vi.fn(),
}));

const course = (code, term, extra = {}) => ({
  code,
  title: `${code} title`,
  term,
  grade: "A",
  credits: 3,
  status: "COMPLETED",
  ...extra,
});
/* what the stubbed reader "read": invented sample data, terms named as a transcript prints them */
const READ = [
  course("FINE 3010", "2024 Fall"),
  course("ACCT 2010", "2024 Fall", { grade: "B" }),
  course("ECON 1010", "2025 Spring", { grade: null, status: "IN_PROGRESS" }),
];
const TERMS = [
  { term: "2024 Fall", deansList: true, program: "School of Sample Studies", withdrawnOn: null, transferCredits: [], current: null, cumulative: null },
];

const pdf = (name = "transcript.pdf", type = "application/pdf") => new File(["%PDF-1.7"], name, { type });

const consentBox = () => screen.getByRole("checkbox", { name: /I authorize Streetcar to read my unofficial transcript/ });
const fileInput = () => screen.getByLabelText(/Choose your transcript PDF|Try again/);
const choose = (file) => fireEvent.change(fileInput(), { target: { files: [file] } });

/** Agrees, chooses a PDF, and waits for the review. */
async function readToReview(onSaved = vi.fn()) {
  render(<RecordPhase onSaved={onSaved} />);
  fireEvent.click(consentBox());
  choose(pdf());
  await screen.findByRole("heading", { name: "Check your courses" });
  return onSaved;
}

describe("RecordPhase", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    readTranscript.mockResolvedValue({ courses: READ, terms: TERMS });
  });

  test("renders the upload step with how to get the PDF, the consent unticked and the picker locked", () => {
    // Arrange
    render(<RecordPhase onSaved={vi.fn()} />);

    // Act: nothing to act on; this checks what rendered

    // Assert
    expect(screen.getByRole("heading", { name: "Show us your transcript." })).toBeInTheDocument();
    expect(screen.getByText(/We need your unofficial transcript, as a PDF\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "What is FERPA?" })).toBeInTheDocument();
    expect(screen.getByText("Download your unofficial transcript as a PDF.")).toBeInTheDocument();
    expect(screen.getByText(/sent to Anthropic's Claude to read the courses on it/)).toBeInTheDocument();
    expect(consentBox()).not.toBeChecked();
    expect(fileInput()).toBeDisabled();
    expect(fileInput()).toHaveAttribute("type", "file");
    expect(fileInput()).toHaveAttribute("accept", "application/pdf,.pdf");
  });

  test("the FERPA dialog's first control bullet says nothing is read until the student agrees", async () => {
    // Arrange
    render(<RecordPhase onSaved={vi.fn()} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "What is FERPA?" }));

    // Assert
    expect(
      await screen.findByText("You control what is shared. Nothing is read until you agree."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Revoke access/)).toBeNull();
  });

  test("consenting unlocks the picker, and a chosen PDF is read and listed under its terms", async () => {
    // Arrange
    render(<RecordPhase onSaved={vi.fn()} />);
    const file = pdf();

    // Act
    fireEvent.click(consentBox());
    choose(file);

    // Assert
    expect(await screen.findByRole("heading", { name: "Check your courses" })).toBeInTheDocument();
    expect(readTranscript).toHaveBeenCalledWith(file);
    const [spring, fall] = screen.getAllByTestId("term-section");
    expect(within(spring).getByRole("heading", { name: "2025 Spring" })).toBeInTheDocument();
    expect(within(spring).getByText("3 credits · In progress")).toBeInTheDocument();
    expect(within(fall).getByText("Dean's List")).toBeInTheDocument();
    expect(within(fall).getByText("School of Sample Studies")).toBeInTheDocument();
    expect(within(fall).getByText("FINE 3010 · FINE 3010 title")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save 3 courses" })).toBeEnabled();
  });

  test("while the transcript is read, the step says it can take up to a minute", async () => {
    // Arrange
    readTranscript.mockReturnValue(new Promise(() => {}));
    render(<RecordPhase onSaved={vi.fn()} />);
    fireEvent.click(consentBox());

    // Act
    choose(pdf());

    // Assert
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Reading your transcript. This can take up to a minute.",
    );
    expect(consentBox()).toBeDisabled();
  });

  test("a file that is not a PDF is refused without being sent", () => {
    // Arrange
    render(<RecordPhase onSaved={vi.fn()} />);
    fireEvent.click(consentBox());

    // Act
    choose(pdf("notes.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"));

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent(
      "That file is not a PDF. Download your unofficial transcript as a PDF and try again.",
    );
    expect(readTranscript).not.toHaveBeenCalled();
  });

  test("a file over 10 MB is refused without being sent", () => {
    // Arrange
    render(<RecordPhase onSaved={vi.fn()} />);
    fireEvent.click(consentBox());
    const big = pdf();
    Object.defineProperty(big, "size", { value: 10 * 1024 * 1024 + 1 });

    // Act
    choose(big);

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent("That file is too large. The limit is 10 MB.");
    expect(readTranscript).not.toHaveBeenCalled();
  });

  test("a reading the server refuses shows its message and offers to try again", async () => {
    // Arrange
    readTranscript.mockRejectedValue(new Error("Reading transcripts is not set up on this server."));
    render(<RecordPhase onSaved={vi.fn()} />);
    fireEvent.click(consentBox());

    // Act
    choose(pdf());

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Reading transcripts is not set up on this server.");
    expect(screen.getByLabelText("Try again")).toBeEnabled();
  });

  test("removing a course and saving sends the checked list, then hands on what the server kept", async () => {
    // Arrange
    const kept = READ.slice(1).map((c) => ({ ...c, inCatalogue: true }));
    saveCompletedCourses.mockResolvedValue(kept);
    const onSaved = await readToReview();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Remove FINE 3010" }));
    fireEvent.click(screen.getByRole("button", { name: "Save 2 courses" }));

    // Assert
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(kept, TERMS));
    expect(saveCompletedCourses).toHaveBeenCalledWith(READ.slice(1));
  });

  test("a save the server refuses keeps the review open with the reason", async () => {
    // Arrange
    saveCompletedCourses.mockRejectedValue(new Error("Unable to save your courses. Please try again."));
    const onSaved = await readToReview();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Save 3 courses" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to save your courses. Please try again.");
    expect(screen.getByRole("heading", { name: "Check your courses" })).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });

  test("removing every course leaves nothing to save, and a different PDF can be uploaded", async () => {
    // Arrange
    await readToReview();

    // Act
    for (const c of READ) fireEvent.click(screen.getByRole("button", { name: `Remove ${c.code}` }));

    // Assert
    expect(screen.getByText("Nothing is left to save. Upload a different PDF to start again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save 0 courses" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Upload a different PDF" }));
    expect(screen.getByRole("heading", { name: "Show us your transcript." })).toBeInTheDocument();
  });
});
