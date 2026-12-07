import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { AUDIT_STEPS } from "../components/audit/auditSteps";

jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));

const course = (code, term, extra = {}) => ({
  code,
  title: `${code} title`,
  term,
  grade: "A",
  credits: 3,
  status: "COMPLETED",
  ...extra,
});
const READ = [
  course("ACCT 2010", "Fall 2023"),
  course("MATH 1210", "Spring 2024", { credits: 4, grade: "B+" }),
  course("CMPS 1500", "Fall 2023", { grade: null }),
];
const PDF = { uri: "file:///cache/audit.pdf", name: "audit.pdf", size: 120_000, mimeType: "application/pdf" };
const picked = (file = PDF) => DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: false, assets: [file] });

/** Opens the schedule tab with the server holding `saved`, and walks to the consent step. */
async function openConsent(routes, saved = []) {
  const fetchMock = mockApi({ "GET /me/completed-courses": json(saved), ...routes });
  await renderApp({ session: STUDENT, url: "/student/schedule" });
  await fireEvent.press(await screen.findByRole("button", { name: "Add your past courses" }));
  await fireEvent.press(await screen.findByRole("button", { name: "I have my PDF" }));
  return fetchMock;
}
const agree = () => fireEvent.press(screen.getByRole("checkbox", { name: /I agree to send my degree audit/ }));
const callTo = (fetchMock, method, path) =>
  fetchMock.mock.calls.find(([url, init]) => url === `http://api.test${path}` && init.method === method);

/* Jest's FormData is Node's, which would turn the {uri, name, type} file part into text; the phone's
   own FormData understands it. This records what was appended instead. */
class RecordingFormData {
  parts = [];
  append(name, value) {
    this.parts.push({ name, value });
  }
}

describe("importing a degree audit", () => {
  const realFormData = globalThis.FormData;
  beforeEach(() => {
    globalThis.FormData = RecordingFormData;
  });
  afterEach(async () => {
    globalThis.FormData = realFormData;
    await backToRealTimers();
  });

  test("with nothing saved, the schedule offers to add past courses and the button opens the guide", async () => {
    // Arrange
    mockApi({ "GET /me/completed-courses": json([]) });
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Add your past courses" }));

    // Assert
    expect(await screen.findByText("Get your degree audit")).toBeOnTheScreen();
    for (const step of AUDIT_STEPS) expect(screen.getByText(step)).toBeOnTheScreen();
  });

  test("the guide's steps are neutral: no link or menu name is invented", () => {
    // Assert
    expect(AUDIT_STEPS.join(" ")).not.toMatch(/https?:|www\.|\.edu|\.com/i);
    expect(AUDIT_STEPS.join(" ")).not.toMatch(/[–—!]/);
  });

  test("the file cannot be picked until the student agrees to send it to Claude", async () => {
    // Arrange
    await openConsent({});
    const choose = screen.getByRole("button", { name: "Choose your PDF" });
    expect(screen.getByText(/sent to Anthropic's Claude to read the courses on it/)).toBeOnTheScreen();
    expect(screen.getByText(/does not store the PDF/)).toBeOnTheScreen();

    // Act
    await fireEvent.press(choose);

    // Assert
    expect(choose).toBeDisabled();
    expect(DocumentPicker.getDocumentAsync).not.toHaveBeenCalled();

    // Act
    await agree();

    // Assert
    expect(screen.getByRole("button", { name: "Choose your PDF" })).toBeEnabled();
  });

  test("a PDF is sent with consent and the courses read are shown by term for review", async () => {
    // Arrange
    picked();
    const fetchMock = await openConsent({ "POST /me/degree-audit": json({ courses: READ }) });
    await agree();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Choose your PDF" }));

    // Assert
    expect(await screen.findByText("Check your courses")).toBeOnTheScreen();
    expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledWith({ type: "application/pdf", copyToCacheDirectory: true });
    const [, init] = callTo(fetchMock, "POST", "/me/degree-audit");
    expect(init.headers.Authorization).toBe("Bearer student-token");
    expect(init.headers["Content-Type"]).toBeUndefined();
    const sent = Object.fromEntries(init.body.parts.map((p) => [p.name, p.value]));
    expect(sent.consent).toBe("true");
    /* sent as an expo-file-system File, the only kind of local file Expo's fetch can send */
    expect(sent.file).toBeInstanceOf(File);
    expect(sent.file.uri).toBe(PDF.uri);
    expect(screen.getByText("Spring 2024 · 4 credits")).toBeOnTheScreen();
    expect(screen.getByText("Fall 2023 · 6 credits")).toBeOnTheScreen();
    expect(screen.getByText("MATH 1210 · MATH 1210 title")).toBeOnTheScreen();
    expect(screen.getAllByTestId("audit-course")).toHaveLength(3);
  });

  test("while the audit is read, the sheet says it can take up to a minute", async () => {
    // Arrange
    picked();
    let finish;
    mockApi({
      "GET /me/completed-courses": json([]),
      "POST /me/degree-audit": () => new Promise((resolve) => (finish = resolve)),
    });
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await fireEvent.press(await screen.findByRole("button", { name: "Add your past courses" }));
    await fireEvent.press(await screen.findByRole("button", { name: "I have my PDF" }));
    await agree();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Choose your PDF" }));

    // Assert
    expect(await screen.findByText("Reading your audit. This can take up to a minute.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Choose your PDF" })).toBeNull();
    finish(json({ courses: READ }));
    expect(await screen.findByText("Check your courses")).toBeOnTheScreen();
  });

  test("removing a course and saving sends the rest, and the schedule then shows them by term, newest first", async () => {
    // Arrange
    picked();
    const saved = [READ[0], READ[1]].map((c) => ({ ...c, inCatalogue: false }));
    const fetchMock = await openConsent({
      "POST /me/degree-audit": json({ courses: READ }),
      "PUT /me/completed-courses": json(saved),
    });
    await agree();
    await fireEvent.press(screen.getByRole("button", { name: "Choose your PDF" }));
    await screen.findByText("Check your courses");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Remove CMPS 1500" }));
    await fireEvent.press(screen.getByRole("button", { name: "Save 2 courses" }));

    // Assert
    const [, put] = await waitForCall(fetchMock, "PUT", "/me/completed-courses");
    expect(JSON.parse(put.body)).toEqual([READ[0], READ[1]]);
    expect(put.headers["Content-Type"]).toBe("application/json");
    expect(await screen.findByText("Past courses · 7 credits earned")).toBeOnTheScreen();
    const terms = screen.getAllByTestId("past-term");
    expect(within(terms[0]).getByText("Spring 2024 · 4 credits")).toBeOnTheScreen();
    expect(within(terms[1]).getByText("Fall 2023 · 3 credits")).toBeOnTheScreen();
    expect(screen.queryByText("Check your courses")).toBeNull();
    expect(screen.getByRole("link", { name: "Update from your degree audit" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add your past courses" })).toBeNull();
  });

  test("a document that is not a degree audit shows the server's message and lets the student try again", async () => {
    // Arrange
    picked();
    await openConsent({
      "POST /me/degree-audit": json({ message: "That file does not look like a Tulane degree audit." }, 422),
    });
    await agree();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Choose your PDF" }));

    // Assert
    expect(await screen.findByText("That file does not look like a Tulane degree audit.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Choose your PDF" })).toBeEnabled();
  });

  test("a server without the audit reader set up says so plainly", async () => {
    // Arrange
    picked();
    await openConsent({
      "POST /me/degree-audit": json({ message: "Reading degree audits is not set up on this server." }, 503),
    });
    await agree();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Choose your PDF" }));

    // Assert
    expect(await screen.findByText("Reading degree audits is not set up on this server.")).toBeOnTheScreen();
  });

  test("a network failure is shown as the server not answering", async () => {
    // Arrange
    picked();
    await openConsent({
      "POST /me/degree-audit": () => {
        throw new Error("Network request failed");
      },
    });
    await agree();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Choose your PDF" }));

    // Assert
    expect(await screen.findByText(/^The server is not answering yet/)).toBeOnTheScreen();
  });

  test("cancelling the picker changes nothing", async () => {
    // Arrange
    DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: true, assets: null });
    const fetchMock = await openConsent({});
    await agree();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Choose your PDF" }));

    // Assert
    expect(screen.getByRole("button", { name: "Choose your PDF" })).toBeEnabled();
    expect(callTo(fetchMock, "POST", "/me/degree-audit")).toBeUndefined();
  });

  test("a file over 10 MB is refused on the phone, without being sent", async () => {
    // Arrange
    picked({ ...PDF, size: 11 * 1024 * 1024 });
    const fetchMock = await openConsent({});
    await agree();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Choose your PDF" }));

    // Assert
    expect(await screen.findByText("That file is too large. The limit is 10 MB.")).toBeOnTheScreen();
    expect(callTo(fetchMock, "POST", "/me/degree-audit")).toBeUndefined();
  });

  test("a save the server refuses keeps the review open with the reason", async () => {
    // Arrange
    picked();
    await openConsent({
      "POST /me/degree-audit": json({ courses: READ }),
      "PUT /me/completed-courses": json({ message: "Course 1: the code must look like ACCT 2010." }, 400),
    });
    await agree();
    await fireEvent.press(screen.getByRole("button", { name: "Choose your PDF" }));
    await screen.findByText("Check your courses");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save 3 courses" }));

    // Assert
    expect(await screen.findByText("Course 1: the code must look like ACCT 2010.")).toBeOnTheScreen();
    expect(screen.getByText("Check your courses")).toBeOnTheScreen();
  });

  test("with every course removed there is nothing to save", async () => {
    // Arrange
    picked();
    await openConsent({ "POST /me/degree-audit": json({ courses: [READ[0]] }) });
    await agree();
    await fireEvent.press(screen.getByRole("button", { name: "Choose your PDF" }));
    await screen.findByText("Check your courses");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Remove ACCT 2010" }));

    // Assert
    expect(screen.getByRole("button", { name: "Save 0 courses" })).toBeDisabled();
  });

  test("closing the sheet leaves the schedule as it was, and reopening starts at the first step", async () => {
    // Arrange
    await openConsent({});

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Add your past courses" }));

    // Assert
    expect(await screen.findByText("Get your degree audit")).toBeOnTheScreen();
  });

  test("saved courses show on the schedule with an update link instead of the first-time offer", async () => {
    // Arrange
    const saved = [course("ACCT 2010", "Fall 2023"), course("ECON 1010", "Spring 2025", { status: "IN_PROGRESS" })];
    mockApi({ "GET /me/completed-courses": json(saved) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    // Assert
    expect(await screen.findByText("Past courses · 3 credits earned")).toBeOnTheScreen();
    const terms = screen.getAllByTestId("past-term");
    expect(within(terms[0]).getByText("Spring 2025")).toBeOnTheScreen();
    expect(within(terms[0]).getByText("ECON 1010 · ECON 1010 title")).toBeOnTheScreen();
    expect(within(terms[0]).getByText("A · 3 credits · In progress")).toBeOnTheScreen();
    expect(within(terms[1]).getByText("Fall 2023 · 3 credits")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add your past courses" })).toBeNull();
    expect(screen.getByRole("link", { name: "Update from your degree audit" })).toBeOnTheScreen();
  });

  test("the first-time offer waits until the saved list has been asked for, and stays if it could not be", async () => {
    // Arrange
    mockApi({ "GET /me/completed-courses": json({ message: "down" }, 500) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    // Assert
    expect(await screen.findByRole("button", { name: "Add your past courses" })).toBeOnTheScreen();
  });
});

/** The first call to `method path`, once it has been made. */
async function waitForCall(fetchMock, method, path) {
  await waitFor(() => expect(callTo(fetchMock, method, path)).toBeDefined());
  return callTo(fetchMock, method, path);
}
