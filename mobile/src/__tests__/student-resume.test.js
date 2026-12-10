import { fireEvent, screen, within } from "@testing-library/react-native";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));

const NONE = json(null, 204);
const READ = {
  header: { name: "Morgan Thibodaux", contactLine: "morgan@example.edu · New Orleans, LA" },
  sections: [
    {
      title: "Experience",
      entries: [
        {
          mark: "FF",
          heading: "Freeman Finance",
          role: "Analyst Intern",
          place: "New Orleans, LA",
          dates: "Jun 2026 – Aug 2026",
          bullets: [{ lead: "Built a model", rest: " that cut review time." }],
        },
      ],
    },
  ],
  fileName: "resume.pdf",
  updatedAt: "2026-12-07T15:00:00Z",
};
const PDF = { uri: "file:///cache/resume.pdf", name: "resume.pdf", size: 90_000, mimeType: "application/pdf" };

/* Jest's FormData is Node's, which would turn the file part into text. */
class RecordingFormData {
  parts = [];
  append(name, value) {
    this.parts.push({ name, value });
  }
}
const realFormData = globalThis.FormData;
beforeEach(() => {
  globalThis.FormData = RecordingFormData;
});
afterEach(() => {
  globalThis.FormData = realFormData;
  DocumentPicker.getDocumentAsync.mockReset();
});

const HEADLINE = "Finance + CS at Tulane, targeting investment banking";
const BLANK = { headline: "", summary: "", experience: "", skills: "", updatedAt: null };

describe("the Resume tab", () => {
  test("opens on its hero, with no way back to a portal", async () => {
    // Arrange
    mockApi({ "GET /me/resume/structured": NONE, "GET /me/resume": json(BLANK) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/resume" });

    // Assert
    expect(await screen.findByRole("header", { name: "RESUME." })).toBeOnTheScreen();
    expect(screen.getByText("ONE RESUME, READ FROM YOUR PDF.")).toBeOnTheScreen();
    expect(screen.getByText("Upload once, fix any field, and see what your advisor and alumni read.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Back to the portal" })).not.toBeOnTheScreen();
  });

  test("shows the saved resume in editable fields with their counts", async () => {
    // Arrange
    mockApi({ "GET /me/resume/structured": NONE, "GET /me/resume": json({ ...BLANK, headline: "Junior at Tulane", skills: "Excel", updatedAt: "2026-10-03T15:30:00Z" }) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/resume" });

    // Assert
    expect(await screen.findByDisplayValue("Junior at Tulane")).toBeOnTheScreen();
    expect(screen.getByDisplayValue("Excel")).toBeOnTheScreen();
    expect(screen.getByText("Edit the fields")).toBeOnTheScreen();
    expect(screen.getByText(/^Last updated /)).toBeOnTheScreen();
    expect(screen.getByText("16 / 200")).toBeOnTheScreen();
    expect(screen.getByText("5 / 1000")).toBeOnTheScreen();
  });

  test("editing the headline and saving puts the resume and shows Saved", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /me/resume/structured": NONE,
      "GET /me/resume": json(BLANK),
      "PUT /me/resume": json({ ...BLANK, headline: "New headline", updatedAt: "2026-12-06T12:00:00Z" }),
    });
    await renderApp({ session: STUDENT, url: "/student/resume" });
    expect(await screen.findByText("Not saved yet")).toBeOnTheScreen();

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText(HEADLINE), "  New headline ");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(screen.getByText(/^Last updated /)).toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/me/resume",
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ headline: "New headline", summary: "", experience: "", skills: "" }) }),
    );
  });

  test("a blank headline is refused before saving", async () => {
    // Arrange
    mockApi({ "GET /me/resume/structured": NONE, "GET /me/resume": json(BLANK) });
    await renderApp({ session: STUDENT, url: "/student/resume" });
    await screen.findByText("Not saved yet");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByText("Enter a headline.")).toBeOnTheScreen();
  });

  test("a resume read from a PDF shows its file with Replace and Remove, and no upload zone", async () => {
    // Arrange
    mockApi({ "GET /me/resume/structured": json(READ), "GET /me/resume": json(BLANK) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/resume" });

    // Assert
    const card = await screen.findByTestId("resume-pdf-card");
    expect(within(card).getByText("Your resume PDF")).toBeOnTheScreen();
    expect(within(card).getByText(/^Last read /)).toBeOnTheScreen();
    expect(within(card).getByText("resume.pdf")).toBeOnTheScreen();
    expect(within(card).getByText("Read by Claude. The fields below and the preview came from it. The PDF is not stored.")).toBeOnTheScreen();
    expect(within(card).getByRole("button", { name: "Replace resume" })).toBeOnTheScreen();
    expect(within(card).getByRole("button", { name: "Remove" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Choose a resume PDF" })).not.toBeOnTheScreen();
  });

  test("Replace resume brings the consent box and the upload zone back, with Cancel", async () => {
    // Arrange
    mockApi({ "GET /me/resume/structured": json(READ), "GET /me/resume": json(BLANK) });
    await renderApp({ session: STUDENT, url: "/student/resume" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Replace resume" }));

    // Assert
    expect(screen.getByRole("checkbox", { name: /I authorize Streetcar to read my resume/ })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Choose a resume PDF" })).toBeOnTheScreen();
    expect(screen.getByText("PDF only, up to 10 MB")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("button", { name: "Choose a resume PDF" })).not.toBeOnTheScreen();
  });

  test("with no resume, choosing a PDF before agreeing asks for consent", async () => {
    // Arrange
    mockApi({ "GET /me/resume/structured": NONE, "GET /me/resume": json(BLANK) });
    await renderApp({ session: STUDENT, url: "/student/resume" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Choose a resume PDF" }));

    // Assert
    expect(await screen.findByText("Please agree to send your resume to be read before uploading it.")).toBeOnTheScreen();
    expect(DocumentPicker.getDocumentAsync).not.toHaveBeenCalled();
  });

  test("after consent, a chosen PDF is read, shown, and fills the blank fields", async () => {
    // Arrange
    DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: false, assets: [PDF] });
    const fetch = mockApi({
      "GET /me/resume/structured": NONE,
      "GET /me/resume": json(BLANK),
      "POST /me/resume/pdf": json(READ),
    });
    await renderApp({ session: STUDENT, url: "/student/resume" });
    await screen.findByRole("button", { name: "Choose a resume PDF" });

    // Act
    await fireEvent.press(screen.getByRole("checkbox", { name: /I authorize Streetcar to read my resume/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose a resume PDF" }));

    // Assert
    expect(await screen.findByText("Freeman Finance")).toBeOnTheScreen();
    expect(screen.getByText("Morgan Thibodaux")).toBeOnTheScreen();
    expect(screen.getByText("MT")).toBeOnTheScreen();
    expect(screen.getByText("Jun 2026 to Aug 2026")).toBeOnTheScreen();
    expect(screen.getByDisplayValue("Freeman Finance: Analyst Intern. Built a model that cut review time.")).toBeOnTheScreen();
    expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledWith({ type: "application/pdf", copyToCacheDirectory: true });
    const [, init] = fetch.mock.calls.find(([url, i]) => url === "http://api.test/me/resume/pdf" && i.method === "POST");
    const sent = Object.fromEntries(init.body.parts.map((p) => [p.name, p.value]));
    expect(sent.consent).toBe("true");
    expect(sent.file).toBeInstanceOf(File);
    expect(sent.file.uri).toBe(PDF.uri);
  });

  test("a resume the server will not read shows its reason and keeps the upload zone", async () => {
    // Arrange
    DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: false, assets: [PDF] });
    mockApi({
      "GET /me/resume/structured": NONE,
      "GET /me/resume": json(BLANK),
      "POST /me/resume/pdf": json({ message: "That file does not look like a resume." }, 422),
    });
    await renderApp({ session: STUDENT, url: "/student/resume" });
    await screen.findByRole("button", { name: "Choose a resume PDF" });

    // Act
    await fireEvent.press(screen.getByRole("checkbox", { name: /I authorize Streetcar to read my resume/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose a resume PDF" }));

    // Assert
    expect(await screen.findByText("That file does not look like a resume.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Choose a resume PDF" })).toBeOnTheScreen();
  });

  test("Remove clears the saved resume and brings back the upload zone", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /me/resume/structured": json(READ),
      "GET /me/resume": json(BLANK),
      "DELETE /me/resume/structured": NONE,
    });
    await renderApp({ session: STUDENT, url: "/student/resume" });
    await screen.findByText("Freeman Finance");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Remove" }));

    // Assert
    expect(await screen.findByRole("button", { name: "Choose a resume PDF" })).toBeOnTheScreen();
    expect(screen.queryByText("Freeman Finance")).not.toBeOnTheScreen();
    expect(screen.getByText("Upload a PDF to see how your advisor and alumni read it.")).toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith("http://api.test/me/resume/structured", expect.objectContaining({ method: "DELETE" }));
  });

  test("How your advisor and alumni see it opens the full view of the student's own resume", async () => {
    // Arrange
    mockApi({
      "GET /me/resume/structured": json(READ),
      "GET /me/resume": json(BLANK),
      "GET /account": json({ id: 42, name: "Morgan Thibodaux", role: "STUDENT" }),
      "GET /resumes/42": json(READ),
    });
    await renderApp({ session: STUDENT, url: "/student/resume" });
    expect(await screen.findByText("How your advisor and alumni see it")).toBeOnTheScreen();

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Open full view" }));

    // Assert
    expect(await screen.findByText("READ FROM THE PDF MORGAN UPLOADED.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/resumes/42");
  });

  test("Save and the resume buttons are at least 44 points tall", async () => {
    // Arrange
    mockApi({ "GET /me/resume/structured": json(READ), "GET /me/resume": json(BLANK) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/resume" });

    // Assert
    for (const name of ["Replace resume", "Remove", "Save"]) {
      const button = await screen.findByRole("button", { name });
      expect(button).toHaveStyle({ minHeight: 44 });
    }
  });

  test("the old resume page now opens the Resume tab", async () => {
    // Arrange
    mockApi({ "GET /me/resume/structured": NONE, "GET /me/resume": json(BLANK) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/resume" });

    // Assert
    expect(await screen.findByText("ONE RESUME, READ FROM YOUR PDF.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/student/resume");
  });
});
