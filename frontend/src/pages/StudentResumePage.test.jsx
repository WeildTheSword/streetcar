import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { StudentResumePage } from "./StudentResumePage";
import { fetchAccount } from "@/services/advisorService";
import {
  fetchResume,
  fetchStructuredResume,
  removeStructuredResume,
  saveResume,
  uploadResumePdf,
} from "@/services/studentService";

vi.mock("@/services/studentService");
vi.mock("@/services/advisorService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { role: "STUDENT", displayName: "Morgan Thibodaux", subtitle: "Finance + CS · Junior", initials: "MT" },
    logout: vi.fn(),
  }),
}));

const RESUME = {
  headline: "Finance + CS, Tulane '27",
  summary: "Junior targeting investment banking.",
  experience: "Analyst intern, Whitney Bank",
  skills: "Excel, Python",
  updatedAt: "2026-11-10T15:00:00Z",
};
const EMPTY = { headline: "", summary: "", experience: "", skills: "", updatedAt: null };

const READ = {
  header: { name: "Morgan Thibodaux", contactLine: "morgan@example.edu · New Orleans, LA" },
  sections: [
    {
      title: "Experience",
      entries: [
        {
          mark: "HW", heading: "Hancock Whitney", role: "Summer Analyst", place: "New Orleans, LA",
          dates: "Jun 2026 – Aug 2026", bullets: [{ lead: "Built", rest: " a three-statement model." }],
        },
      ],
    },
    {
      title: "Skills",
      entries: [{ mark: "SK", heading: "Excel modeling, Python", role: "", place: "", dates: "", bullets: [] }],
    },
  ],
  fileName: "Morgan_Thibodaux_Resume.pdf",
  updatedAt: "2026-12-07T15:00:00Z",
};

const pdf = () => new File(["%PDF-1.7"], "resume.pdf", { type: "application/pdf" });

const renderPage = () =>
  render(
    <MemoryRouter>
      <StudentResumePage />
    </MemoryRouter>,
  );

describe("StudentResumePage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchAccount.mockResolvedValue({ id: 42, name: "Morgan Thibodaux", role: "STUDENT" });
  });

  test("renders the Resume place: hero, the PDF card, the preview with Open full view, and the fields", async () => {
    // Arrange
    fetchResume.mockResolvedValue(RESUME);
    fetchStructuredResume.mockResolvedValue(READ);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByRole("heading", { level: 2, name: "Morgan Thibodaux" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "RESUME." })).toBeInTheDocument();
    expect(screen.getByText("ONE RESUME, READ FROM YOUR PDF.")).toBeInTheDocument();
    expect(screen.getByText("Upload once, fix any field, and see what your advisor and alumni read.")).toBeInTheDocument();
    const pdfCard = screen.getByRole("heading", { name: "Your resume PDF" }).closest("section");
    expect(within(pdfCard).getByText(/^Last read /)).toBeInTheDocument();
    expect(within(pdfCard).getByText("Morgan_Thibodaux_Resume.pdf")).toBeInTheDocument();
    expect(
      within(pdfCard).getByText("Read by Claude. The fields below and the preview came from it. The PDF is not stored."),
    ).toBeInTheDocument();
    expect(within(pdfCard).getByRole("button", { name: "Replace resume" })).toBeInTheDocument();
    expect(within(pdfCard).getByRole("button", { name: "Remove" })).toBeInTheDocument();
    const preview = screen.getByRole("heading", { name: "How your advisor and alumni see it" }).closest("section");
    expect(within(preview).getByRole("heading", { level: 3, name: "Experience" })).toBeInTheDocument();
    expect(await within(preview).findByRole("link", { name: "Open full view" })).toHaveAttribute("href", "/resumes/42");
    expect(screen.getByRole("heading", { name: "Edit the fields" })).toBeInTheDocument();
    expect(await screen.findByLabelText("Headline")).toHaveValue("Finance + CS, Tulane '27");
    expect(screen.getByText(/^Last updated /)).toBeInTheDocument();
    expect(screen.getByText("24 / 200")).toBeInTheDocument();
    expect(screen.getByText("13 / 1000")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Resume/ })).toHaveAttribute("aria-current", "page");
  });

  test("with no PDF read yet it shows the consent and drop zone, and the preview says what to do", async () => {
    // Arrange
    fetchResume.mockResolvedValue(RESUME);
    fetchStructuredResume.mockResolvedValue(null);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("Drag a resume PDF here, or choose one")).toBeInTheDocument();
    expect(screen.getByText("PDF only, up to 10 MB")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /I authorize Streetcar to read my resume under the FERPA School-Official Authorization\./ })).not.toBeChecked();
    expect(screen.getByText("Upload a PDF to see how your advisor and alumni read it.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open full view" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Replace resume" })).not.toBeInTheDocument();
  });

  test("typing updates the field's counter", async () => {
    // Arrange
    fetchResume.mockResolvedValue(EMPTY);
    fetchStructuredResume.mockResolvedValue(null);
    renderPage();
    const headline = await screen.findByLabelText("Headline");

    // Act
    fireEvent.change(headline, { target: { value: "Finance + CS analyst" } });

    // Assert
    expect(screen.getByText("20 / 200")).toBeInTheDocument();
  });

  test("saving sends the form and confirms it", async () => {
    // Arrange
    fetchResume.mockResolvedValue(EMPTY);
    fetchStructuredResume.mockResolvedValue(null);
    saveResume.mockResolvedValue({ ...RESUME, updatedAt: "2026-11-17T18:00:00Z" });
    renderPage();
    expect(await screen.findByText("Not saved yet")).toBeInTheDocument();

    // Act
    fireEvent.change(screen.getByLabelText("Headline"), { target: { value: "  Finance + CS, Tulane '27 " } });
    fireEvent.change(screen.getByLabelText("Skills"), { target: { value: "Excel, Python" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByRole("status")).toHaveTextContent("Saved");
    expect(saveResume).toHaveBeenCalledWith({
      headline: "Finance + CS, Tulane '27", summary: "", experience: "", skills: "Excel, Python",
    });
    expect(screen.getByText(/^Last updated /)).toBeInTheDocument();
  });

  test("a blank headline is shown inline and nothing is saved", async () => {
    // Arrange
    fetchResume.mockResolvedValue(RESUME);
    fetchStructuredResume.mockResolvedValue(null);
    renderPage();
    await screen.findByLabelText("Headline");

    // Act
    fireEvent.change(screen.getByLabelText("Headline"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a headline.");
    expect(screen.getByLabelText("Headline")).toHaveAttribute("aria-invalid", "true");
    expect(saveResume).not.toHaveBeenCalled();
  });

  test("a field over its limit is shown inline and nothing is saved", async () => {
    // Arrange
    fetchResume.mockResolvedValue(RESUME);
    fetchStructuredResume.mockResolvedValue(null);
    renderPage();
    await screen.findByLabelText("Headline");

    // Act
    fireEvent.change(screen.getByLabelText("Skills"), { target: { value: "x".repeat(1001) } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent("Keep the skills to 1000 characters.");
    expect(screen.getByText("1001 / 1000")).toBeInTheDocument();
    expect(saveResume).not.toHaveBeenCalled();
  });

  test("a server validation error is shown", async () => {
    // Arrange
    fetchResume.mockResolvedValue(RESUME);
    fetchStructuredResume.mockResolvedValue(null);
    saveResume.mockRejectedValue(new Error("headline must be at most 200 characters"));
    renderPage();
    await screen.findByLabelText("Headline");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("headline must be at most 200 characters");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  describe("the resume read from a PDF", () => {
    test("uploading needs the student's consent first", async () => {
      // Arrange
      fetchResume.mockResolvedValue(RESUME);
      fetchStructuredResume.mockResolvedValue(null);
      renderPage();
      const input = await screen.findByLabelText("Choose a resume PDF");

      // Act
      fireEvent.change(input, { target: { files: [pdf()] } });

      // Assert
      expect(uploadResumePdf).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent("Please agree to send your resume to be read before uploading it.");
    });

    test("while the PDF is read it says so", async () => {
      // Arrange
      fetchResume.mockResolvedValue(RESUME);
      fetchStructuredResume.mockResolvedValue(null);
      uploadResumePdf.mockReturnValue(new Promise(() => {}));
      renderPage();
      const input = await screen.findByLabelText("Choose a resume PDF");

      // Act
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.change(input, { target: { files: [pdf()] } });

      // Assert
      expect(await screen.findByText("Reading your resume. This can take up to a minute.")).toBeInTheDocument();
      expect(screen.getByRole("checkbox")).toBeDisabled();
    });

    test("uploading with consent shows the preview and fills the blank fields from the PDF", async () => {
      // Arrange
      fetchResume.mockResolvedValue({ ...EMPTY, headline: "Finance + CS analyst" });
      fetchStructuredResume.mockResolvedValue(null);
      uploadResumePdf.mockResolvedValue(READ);
      renderPage();
      const input = await screen.findByLabelText("Choose a resume PDF");
      await screen.findByLabelText("Headline");

      // Act
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.change(input, { target: { files: [pdf()] } });

      // Assert
      expect(await screen.findByRole("heading", { level: 2, name: "Morgan Thibodaux" })).toBeInTheDocument();
      expect(uploadResumePdf).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("button", { name: "Replace resume" })).toBeInTheDocument();
      expect(screen.getByLabelText("Headline")).toHaveValue("Finance + CS analyst");
      expect(screen.getByLabelText("Experience")).toHaveValue("Hancock Whitney: Summer Analyst. Built a three-statement model.");
      expect(screen.getByLabelText("Skills")).toHaveValue("Excel modeling, Python");
      expect(saveResume).not.toHaveBeenCalled();
    });

    test("a refused upload shows the reason and keeps the upload area", async () => {
      // Arrange
      fetchResume.mockResolvedValue(RESUME);
      fetchStructuredResume.mockResolvedValue(null);
      uploadResumePdf.mockRejectedValue(new Error("That file does not look like a resume."));
      renderPage();
      const input = await screen.findByLabelText("Choose a resume PDF");

      // Act
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.change(input, { target: { files: [pdf()] } });

      // Assert
      expect(await screen.findByText("That file does not look like a resume.")).toBeInTheDocument();
      expect(screen.getByLabelText("Choose a resume PDF")).toBeInTheDocument();
    });

    test("a file that is not a PDF is refused before it is sent", async () => {
      // Arrange
      fetchResume.mockResolvedValue(RESUME);
      fetchStructuredResume.mockResolvedValue(null);
      renderPage();
      const input = await screen.findByLabelText("Choose a resume PDF");

      // Act
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.change(input, { target: { files: [new File(["x"], "resume.docx", { type: "text/plain" })] } });

      // Assert
      expect(await screen.findByRole("alert")).toHaveTextContent("That file is not a PDF.");
      expect(uploadResumePdf).not.toHaveBeenCalled();
    });

    test("a PDF over 10 MB is refused before it is sent", async () => {
      // Arrange
      fetchResume.mockResolvedValue(RESUME);
      fetchStructuredResume.mockResolvedValue(null);
      renderPage();
      const input = await screen.findByLabelText("Choose a resume PDF");
      const big = pdf();
      Object.defineProperty(big, "size", { value: 10 * 1024 * 1024 + 1 });

      // Act
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.change(input, { target: { files: [big] } });

      // Assert
      expect(await screen.findByRole("alert")).toHaveTextContent("That file is too large. The limit is 10 MB.");
      expect(uploadResumePdf).not.toHaveBeenCalled();
    });

    test("Replace resume opens the drop zone again, and Cancel closes it", async () => {
      // Arrange
      fetchResume.mockResolvedValue(RESUME);
      fetchStructuredResume.mockResolvedValue(READ);
      renderPage();
      fireEvent.click(await screen.findByRole("button", { name: "Replace resume" }));
      const opened = screen.queryByText("Drag a resume PDF here, or choose one") !== null;

      // Act
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

      // Assert
      expect(opened).toBe(true);
      expect(screen.queryByText("Drag a resume PDF here, or choose one")).not.toBeInTheDocument();
      expect(screen.getByText("Morgan_Thibodaux_Resume.pdf")).toBeInTheDocument();
    });

    test("Remove clears the saved resume and brings back the drop zone", async () => {
      // Arrange
      fetchResume.mockResolvedValue(RESUME);
      fetchStructuredResume.mockResolvedValue(READ);
      removeStructuredResume.mockResolvedValue(null);
      renderPage();
      expect(await screen.findByRole("heading", { level: 2, name: "Morgan Thibodaux" })).toBeInTheDocument();

      // Act
      fireEvent.click(screen.getByRole("button", { name: "Remove" }));

      // Assert
      expect(await screen.findByLabelText("Choose a resume PDF")).toBeInTheDocument();
      expect(removeStructuredResume).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(screen.queryByRole("heading", { level: 2, name: "Morgan Thibodaux" })).not.toBeInTheDocument());
      expect(screen.getByText("Upload a PDF to see how your advisor and alumni read it.")).toBeInTheDocument();
    });
  });
});
