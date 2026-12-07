import { fireEvent, screen } from "@testing-library/react-native";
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

describe("student resume page", () => {
  test("shows the saved resume in editable fields", async () => {
    // Arrange
    mockApi({ "GET /me/resume/structured": NONE, "GET /me/resume": json({ ...BLANK, headline: "Junior at Tulane", skills: "Excel", updatedAt: "2026-10-03T15:30:00Z" }) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/resume" });

    // Assert
    expect(await screen.findByDisplayValue("Junior at Tulane")).toBeOnTheScreen();
    expect(screen.getByDisplayValue("Excel")).toBeOnTheScreen();
    expect(screen.getByText(/^Last updated /)).toBeOnTheScreen();
  });

  test("editing the headline and saving puts the resume and shows Saved", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /me/resume/structured": NONE,
      "GET /me/resume": json(BLANK),
      "PUT /me/resume": json({ ...BLANK, headline: "New headline", updatedAt: "2026-12-06T12:00:00Z" }),
    });
    await renderApp({ session: STUDENT, url: "/student-records/resume" });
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
    await renderApp({ session: STUDENT, url: "/student-records/resume" });
    await screen.findByText("Not saved yet");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByText("Enter a headline.")).toBeOnTheScreen();
  });

  test("a saved resume read from a PDF is shown in the approved layout", async () => {
    // Arrange
    mockApi({ "GET /me/resume/structured": json(READ), "GET /me/resume": json(BLANK) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/resume" });

    // Assert
    expect(await screen.findByText("Morgan Thibodaux")).toBeOnTheScreen();
    expect(screen.getByText("MT")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Experience" })).toBeOnTheScreen();
    expect(screen.getByText("Freeman Finance")).toBeOnTheScreen();
    expect(screen.getByText("Analyst Intern")).toBeOnTheScreen();
    expect(screen.getByText("Jun 2026 to Aug 2026")).toBeOnTheScreen();
    expect(screen.getByText("Built a model")).toBeOnTheScreen();
    expect(screen.getByText(/that cut review time\./)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Replace resume" })).toBeOnTheScreen();
  });

  test("choosing a PDF needs consent, then reads it and shows the resume", async () => {
    // Arrange
    DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: false, assets: [PDF] });
    const fetch = mockApi({
      "GET /me/resume/structured": NONE,
      "GET /me/resume": json(BLANK),
      "POST /me/resume/pdf": json(READ),
    });
    await renderApp({ session: STUDENT, url: "/student-records/resume" });
    await screen.findByText("Upload your resume");
    expect(screen.getByRole("button", { name: "Choose your resume PDF" })).toBeDisabled();

    // Act
    await fireEvent.press(screen.getByRole("checkbox", { name: /I authorize Streetcar to read my resume/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose your resume PDF" }));

    // Assert
    expect(await screen.findByText("Freeman Finance")).toBeOnTheScreen();
    expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledWith({ type: "application/pdf", copyToCacheDirectory: true });
    const [, init] = fetch.mock.calls.find(([url, i]) => url === "http://api.test/me/resume/pdf" && i.method === "POST");
    const sent = Object.fromEntries(init.body.parts.map((p) => [p.name, p.value]));
    expect(sent.consent).toBe("true");
    expect(sent.file).toBeInstanceOf(File);
    expect(sent.file.uri).toBe(PDF.uri);
  });

  test("a resume the server will not read shows its reason and keeps the upload", async () => {
    // Arrange
    DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: false, assets: [PDF] });
    mockApi({
      "GET /me/resume/structured": NONE,
      "GET /me/resume": json(BLANK),
      "POST /me/resume/pdf": json({ message: "That file does not look like a resume." }, 422),
    });
    await renderApp({ session: STUDENT, url: "/student-records/resume" });
    await screen.findByText("Upload your resume");

    // Act
    await fireEvent.press(screen.getByRole("checkbox", { name: /I authorize Streetcar to read my resume/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose your resume PDF" }));

    // Assert
    expect(await screen.findByText("That file does not look like a resume.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try again" })).toBeOnTheScreen();
  });

  test("Remove clears the saved resume and brings back the upload", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /me/resume/structured": json(READ),
      "GET /me/resume": json(BLANK),
      "DELETE /me/resume/structured": NONE,
    });
    await renderApp({ session: STUDENT, url: "/student-records/resume" });
    await screen.findByText("Freeman Finance");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Remove" }));

    // Assert
    expect(await screen.findByText("Upload your resume")).toBeOnTheScreen();
    expect(screen.queryByText("Freeman Finance")).not.toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith("http://api.test/me/resume/structured", expect.objectContaining({ method: "DELETE" }));
  });
});
