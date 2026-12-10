import { act, fireEvent, screen, within } from "@testing-library/react-native";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { ROW_MS } from "../components/onboarding/useTranscriptReveal";
import { TRANSCRIPT_STEPS } from "../components/audit/auditSteps";
import { termGpa } from "../components/audit/termGroups";
import { forgetCompletedCourses } from "../lib/useCompletedCourses";
import { backToRealTimers, json, mockApi, renderApp, savedSession, STUDENT } from "../testing/renderApp";

jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));

const NEW_STUDENT = { ...STUDENT, onboarded: false };
/* the fixture profile still carries a fixture transcript: the onboarding must not show it */
const MORGAN = {
  name: "Morgan Lee",
  targetRole: "Investment Banking Analyst",
  transcript: [{ term: "Fall 2020", code: "FIXT 1000", title: "Fixture course", credits: 3, grade: "A" }],
};
const course = (code, term, extra = {}) => ({
  code,
  title: `${code} title`,
  term,
  grade: "A",
  credits: 3,
  status: "COMPLETED",
  ...extra,
});
/* what the stub reader "read" from the transcript: invented sample data, terms named as a transcript prints them */
const READ = [
  course("FINE 3010", "2024 Fall"),
  course("ACCT 2010", "2024 Fall", { grade: "B" }),
  course("CMPS 2200", "2025 Spring", { credits: 4, grade: "A-" }),
  course("ECON 1010", "2025 Spring", { grade: null, status: "IN_PROGRESS" }),
];
const totalsRow = (earnedHours, gpa) => ({ earnedHours, qualityHours: earnedHours, qualityPoints: earnedHours * gpa, gpa });
/* the per-term notes and printed totals the stub reader returns with READ */
const TERMS = [
  {
    term: "2024 Fall",
    deansList: true,
    program: "School of Sample Studies, Bachelor of Science",
    withdrawnOn: null,
    transferCredits: [{ institution: "Sample Community College", hours: 6 }],
    current: totalsRow(6, 3.512),
    cumulative: totalsRow(12, 3.756),
  },
  { term: "2025 Spring", deansList: false, program: null, withdrawnOn: null, transferCredits: [], current: null, cumulative: totalsRow(12, 3.756) },
];
const PDF = { uri: "file:///cache/transcript.pdf", name: "transcript.pdf", size: 120_000, mimeType: "application/pdf" };
const picked = (file = PDF) => DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: false, assets: [file] });
const callTo = (fetchMock, method, path) =>
  fetchMock.mock.calls.find(([url, init]) => url === `http://api.test${path}` && init.method === method);

/* Jest's FormData is Node's, which would turn the {uri, name, type} file part into text. */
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

afterEach(async () => {
  globalThis.FormData = realFormData;
  await backToRealTimers();
  forgetCompletedCourses();
  jest.restoreAllMocks();
  DocumentPicker.getDocumentAsync.mockReset();
});

/* each step of the reveal schedules the next after React renders, so time passes in steps */
async function advance(ms) {
  for (let spent = 0; spent < ms; spent += 50) await act(async () => jest.advanceTimersByTime(50));
  await act(async () => jest.advanceTimersByTime(0));
}

/** Opens onboarding with `routes` answering, and walks from the profile form to the upload step. */
async function openUpload(routes = {}) {
  const fetchMock = mockApi({ "GET /students/morgan": json(MORGAN), ...routes });
  await renderApp({ session: NEW_STUDENT });
  await fireEvent.press(await screen.findByRole("button", { name: "Next: upload your transcript" }));
  await screen.findByRole("header", { name: "Show us your transcript." });
  return fetchMock;
}
const agree = () => fireEvent.press(screen.getByRole("checkbox", { name: /I authorize Streetcar to read my unofficial transcript/ }));
const choose = () => fireEvent.press(screen.getByRole("button", { name: "Choose your transcript PDF" }));

describe("a new student's onboarding", () => {
  test("a student who has not onboarded lands on the profile form", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(MORGAN) });

    // Act
    await renderApp({ session: NEW_STUDENT });

    // Assert
    expect(await screen.findByRole("header", { name: "Load your student profile" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Next: upload your transcript" })).toBeOnTheScreen();
  });

  test("the profile form has no Splash Card ID field and no transcript pull", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(MORGAN) });

    // Act
    await renderApp({ session: NEW_STUDENT });
    await screen.findByRole("header", { name: "Load your student profile" });

    // Assert
    expect(screen.queryByText("Student Splash Card ID")).toBeNull();
    expect(screen.queryByText(/Splash Card/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Pull my transcript" })).toBeNull();
  });

  test("What is FERPA? opens the plain-language explanation and Close dismisses it", async () => {
    // Arrange
    await openUpload();
    expect(screen.queryByText("FERPA, briefly")).toBeNull();

    // Act
    await fireEvent.press(screen.getByRole("link", { name: "What is FERPA?" }));

    // Assert
    expect(await screen.findByText("FERPA, briefly")).toBeOnTheScreen();
    expect(screen.getByText("The school-official exception")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("FERPA, briefly")).toBeNull();
  });

  test("an onboarded student goes straight to their side", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(MORGAN) });

    // Act
    await renderApp({ session: STUDENT });

    // Assert
    expect(await screen.findByRole("header", { name: "Investment Banking Analyst" })).toBeOnTheScreen();
  });

  test("the upload step explains how to get the PDF, without inventing a link or menu name", async () => {
    // Act
    await openUpload();

    // Assert
    const slip = screen.getByTestId("transfer-slip");
    for (const step of TRANSCRIPT_STEPS) expect(within(slip).getByText(step)).toBeOnTheScreen();
    expect(TRANSCRIPT_STEPS.join(" ")).not.toMatch(/https?:|www\.|\.edu|\.com/i);
    expect(TRANSCRIPT_STEPS.join(" ")).not.toMatch(/[\u2013\u2014!]/);
    expect(within(slip).getByText(/Streetcar does not store the\s+PDF/)).toBeOnTheScreen();
  });

  test("the PDF cannot be chosen until the student consents", async () => {
    // Arrange
    await openUpload();

    // Act
    await choose();

    // Assert
    expect(screen.getByRole("button", { name: "Choose your transcript PDF" })).toBeDisabled();
    expect(DocumentPicker.getDocumentAsync).not.toHaveBeenCalled();
    await agree();
    expect(screen.getByRole("button", { name: "Choose your transcript PDF" })).toBeEnabled();
  });

  test("choosing a PDF uploads it with consent, and the review lists the courses read under their terms", async () => {
    // Arrange
    picked();
    const fetchMock = await openUpload({ "POST /me/transcript": json({ courses: READ, terms: [] }) });
    await agree();

    // Act
    await choose();

    // Assert
    expect(await screen.findByRole("header", { name: "Check your courses" })).toBeOnTheScreen();
    expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledWith({ type: "application/pdf", copyToCacheDirectory: true });
    const [, init] = callTo(fetchMock, "POST", "/me/transcript");
    expect(init.headers.Authorization).toBe("Bearer student-token");
    const sent = Object.fromEntries(init.body.parts.map((p) => [p.name, p.value]));
    expect(sent.consent).toBe("true");
    /* sent as an expo-file-system File, the only kind of local file Expo's fetch can send */
    expect(sent.file).toBeInstanceOf(File);
    expect(sent.file.uri).toBe(PDF.uri);
    expect(screen.getAllByTestId("audit-course")).toHaveLength(4);
    const terms = screen.getAllByTestId("term-section");
    expect(within(terms[0]).getByRole("header", { name: "2025 Spring" })).toBeOnTheScreen();
    expect(within(terms[0]).getByText("CMPS 2200 · CMPS 2200 title")).toBeOnTheScreen();
    expect(within(terms[1]).getByRole("header", { name: "2024 Fall" })).toBeOnTheScreen();
    expect(within(terms[1]).getByText("FINE 3010 · FINE 3010 title")).toBeOnTheScreen();
  });

  test("with nothing printed, each term's totals are computed on the 4.0 scale", async () => {
    // Arrange
    picked();
    await openUpload({ "POST /me/transcript": json({ courses: READ, terms: [] }) });
    await agree();

    // Act
    await choose();

    // Assert
    const terms = await screen.findAllByTestId("term-section");
    expect(within(terms[0]).getByText("This term: 4 credits · GPA 3.670")).toBeOnTheScreen();
    expect(within(terms[0]).getByText("Cumulative: 10 credits · GPA 3.568")).toBeOnTheScreen();
    expect(within(terms[1]).getByText("This term: 6 credits · GPA 3.500")).toBeOnTheScreen();
    expect(within(terms[1]).getByText("Cumulative: 6 credits · GPA 3.500")).toBeOnTheScreen();
  });

  test("each term shows what the transcript prints: Dean's List, program, transfer credit and its own totals", async () => {
    // Arrange
    picked();
    await openUpload({ "POST /me/transcript": json({ courses: READ, terms: TERMS }) });
    await agree();

    // Act
    await choose();

    // Assert
    const [spring, fall] = await screen.findAllByTestId("term-section");
    expect(within(fall).getByText("Dean's List")).toBeOnTheScreen();
    expect(within(fall).getByText("School of Sample Studies, Bachelor of Science")).toBeOnTheScreen();
    expect(within(fall).getByText("Transfer credit: 6 credits from Sample Community College")).toBeOnTheScreen();
    expect(within(fall).getByText("This term: 6 credits · GPA 3.512")).toBeOnTheScreen();
    expect(within(fall).getByText("Cumulative: 12 credits · GPA 3.756")).toBeOnTheScreen();
    expect(within(spring).queryByText("Dean's List")).toBeNull();
    expect(within(spring).queryByText(/^This term/)).toBeNull();
    expect(within(spring).getByText("Cumulative: 12 credits · GPA 3.756")).toBeOnTheScreen();
  });

  test("while the transcript is read, the step says it can take up to a minute", async () => {
    // Arrange
    picked();
    let finish;
    await openUpload({ "POST /me/transcript": () => new Promise((resolve) => (finish = resolve)) });
    await agree();

    // Act
    await choose();

    // Assert
    expect(await screen.findByText("Reading your transcript. This can take up to a minute.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Choose your transcript PDF" })).toBeNull();
    finish(json({ courses: READ }));
    expect(await screen.findByRole("header", { name: "Check your courses" })).toBeOnTheScreen();
  });

  test("saving sends the checked list, then the transcript step shows the saved courses by term, then the scan finishes onboarding", async () => {
    // Arrange
    picked();
    const posted = [];
    const kept = [READ[0], READ[1], READ[2]];
    const fetchMock = await openUpload({
      "POST /me/transcript": json({ courses: READ, terms: TERMS }),
      "PUT /me/completed-courses": json(kept.map((c) => ({ ...c, inCatalogue: true }))),
      "POST /students/morgan/fingerprint": () => {
        posted.push(true);
        return json(null, 204);
      },
    });
    await agree();
    await choose();
    await screen.findByRole("header", { name: "Check your courses" });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Remove ECON 1010" }));
    await fireEvent.press(screen.getByRole("button", { name: "Save 3 courses" }));
    await advance(0);
    await advance(ROW_MS * 5);

    // Assert
    const [, put] = callTo(fetchMock, "PUT", "/me/completed-courses");
    expect(JSON.parse(put.body)).toEqual(kept);
    expect(screen.getByText("Your unofficial transcript")).toBeOnTheScreen();
    expect(screen.getAllByTestId("transcript-row")).toHaveLength(3);
    expect(screen.getByText("You control what is shared. Nothing is read until you agree.")).toBeOnTheScreen();
    expect(screen.queryByText(/Revoke\s+access any time/)).toBeNull();
    expect(screen.getByText("CMPS 2200")).toBeOnTheScreen();
    expect(screen.getByText("FINE 3010")).toBeOnTheScreen();
    expect(screen.queryByText("FIXT 1000")).toBeNull();
    const [spring, fall] = screen.getAllByTestId("term-section");
    expect(within(spring).getByRole("header", { name: "2025 Spring" })).toBeOnTheScreen();
    expect(within(spring).getByText("CMPS 2200")).toBeOnTheScreen();
    expect(within(fall).getByText("Dean's List")).toBeOnTheScreen();
    expect(within(fall).getByText("This term: 6 credits · GPA 3.512")).toBeOnTheScreen();
    expect(within(fall).getByText("Cumulative: 12 credits · GPA 3.756")).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Issue my ticket" }));
    await advance(0);
    await fireEvent.press(screen.getByRole("button", { name: "Continue to my path" }));
    await advance(0);

    // Assert
    expect(posted).toHaveLength(1);
    expect(await screen.findByRole("header", { name: "Investment Banking Analyst" })).toBeOnTheScreen();
    expect((await savedSession()).onboarded).toBe(true);
  });

  test("the scan names the role the career goal set, read back from the goal on My Path (SCRUM-173)", async () => {
    // Arrange: the server makes the career goal the goal's role once the answers are saved
    picked();
    let goal = null;
    await openUpload({
      "GET /me/onboarding": json(null, 204),
      "PUT /me/onboarding": (init) => {
        goal = { targetRole: "Software Engineer", targetCompany: null };
        return json(JSON.parse(init.body));
      },
      "GET /me/goal": () => (goal ? json(goal) : json(null, 204)),
      "POST /me/transcript": json({ courses: READ, terms: TERMS }),
      "PUT /me/completed-courses": json(READ.map((c) => ({ ...c, inCatalogue: true }))),
    });
    await agree();
    await choose();
    await screen.findByRole("header", { name: "Check your courses" });
    await fireEvent.press(screen.getByRole("button", { name: /^Save \d courses$/ }));
    await advance(0);
    await advance(ROW_MS * 6);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Issue my ticket" }));
    await advance(0);

    // Assert
    expect(screen.getByRole("header", { name: "Software Engineer." })).toBeOnTheScreen();
    expect(screen.queryByText("Investment Banking Analyst")).toBeNull();
  });

  test("a save the server refuses keeps the review open with the reason", async () => {
    // Arrange
    picked();
    await openUpload({
      "POST /me/transcript": json({ courses: READ }),
      "PUT /me/completed-courses": json({ message: "Course 1: the code must look like ACCT 2010." }, 400),
    });
    await agree();
    await choose();
    await screen.findByRole("header", { name: "Check your courses" });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save 4 courses" }));

    // Assert
    expect(await screen.findByText("Course 1: the code must look like ACCT 2010.")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Check your courses" })).toBeOnTheScreen();
  });

  test.each([
    [400, "That file is not a PDF. Save your unofficial transcript as a PDF and try again."],
    [422, "That file does not look like a Tulane unofficial transcript."],
    [502, "We could not read that transcript. Please try again in a moment."],
    [503, "Reading transcripts is not set up on this server."],
  ])("a %i from the reader shows its plain message and lets the student try again", async (status, message) => {
    // Arrange
    picked();
    const answers = [json({ message }, status), json({ courses: READ })];
    await openUpload({ "POST /me/transcript": () => answers.shift() });
    await agree();

    // Act
    await choose();

    // Assert
    expect(await screen.findByText(message)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("header", { name: "Check your courses" })).toBeOnTheScreen();
  });

  test("a failure the server does not explain still gets a plain message", async () => {
    // Arrange
    picked();
    await openUpload({ "POST /me/transcript": json({}, 503) });
    await agree();

    // Act
    await choose();

    // Assert
    expect(await screen.findByText("Reading transcripts is not set up on this server.")).toBeOnTheScreen();
  });

  test("a file over 10 MB is refused on the phone, without being sent", async () => {
    // Arrange
    picked({ ...PDF, size: 11 * 1024 * 1024 });
    const fetchMock = await openUpload();
    await agree();

    // Act
    await choose();

    // Assert
    expect(await screen.findByText("That file is too large. The limit is 10 MB.")).toBeOnTheScreen();
    expect(callTo(fetchMock, "POST", "/me/transcript")).toBeUndefined();
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  });

  test("a file that is not a PDF is refused on the phone, without being sent", async () => {
    // Arrange
    picked({ uri: "file:///cache/notes.docx", name: "notes.docx", size: 2000, mimeType: "application/msword" });
    const fetchMock = await openUpload();
    await agree();

    // Act
    await choose();

    // Assert
    expect(
      await screen.findByText("That file is not a PDF. Download your unofficial transcript as a PDF and try again."),
    ).toBeOnTheScreen();
    expect(callTo(fetchMock, "POST", "/me/transcript")).toBeUndefined();
  });

  test("cancelling the picker changes nothing", async () => {
    // Arrange
    DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: true, assets: null });
    const fetchMock = await openUpload();
    await agree();

    // Act
    await choose();

    // Assert
    expect(screen.getByRole("button", { name: "Choose your transcript PDF" })).toBeEnabled();
    expect(callTo(fetchMock, "POST", "/me/transcript")).toBeUndefined();
  });
});

const HIDDEN = { includeHiddenElements: true };
const stepState = (n, name) => screen.getByLabelText(`Step ${n}: ${name}`).props.accessibilityState;

/** Walks from the profile form to the transcript as read, the checked courses saved. */
async function toTranscript(routes = {}) {
  picked();
  const fetchMock = await openUpload({
    "POST /me/transcript": json({ courses: READ, terms: TERMS }),
    "PUT /me/completed-courses": json(READ.map((c) => ({ ...c, inCatalogue: true }))),
    ...routes,
  });
  await agree();
  await choose();
  await fireEvent.press(await screen.findByRole("button", { name: "Save 4 courses" }));
  await advance(0);
  await advance(ROW_MS * 6);
  return fetchMock;
}

describe("the ALL ABOARD frame (Option B)", () => {
  test("step one stands in the pastel frame: the strip across the top, only the current walk line, no slip number", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(MORGAN) });

    // Act
    await renderApp({ session: NEW_STUDENT });
    await screen.findByRole("header", { name: "Load your student profile" });

    // Assert
    expect(screen.getByTestId("pastel-background", HIDDEN)).toBeOnTheScreen();
    expect(screen.getByLabelText("All aboard.")).toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "Streetcar" })).toBeOnTheScreen();
    expect(stepState(1, "Profile")).toEqual({ selected: true, checked: false });
    expect(stepState(2, "Transcript")).toEqual({ selected: false, checked: false });
    expect(stepState(3, "Ticket")).toEqual({ selected: false, checked: false });
    expect(screen.getAllByTestId(/^walk-\d$/)).toHaveLength(1);
    expect(screen.getByLabelText("Choose your major and when you graduate., now")).toBeOnTheScreen();
    expect(screen.getByText("Transfer")).toBeOnTheScreen();
    expect(screen.queryByText(/No\. ?\d/)).toBeNull();
    expect(screen.queryByText(/fingerprint/i)).toBeNull();
  });

  test("step one asks for the major, graduation and goal only, and Next is the way on", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(MORGAN) });

    // Act
    await renderApp({ session: NEW_STUDENT });
    await screen.findByRole("header", { name: "Load your student profile" });

    // Assert
    expect(screen.getByText("Step one")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Major \/ program: / })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Expected graduation: / })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Where do you want to end up\?: / })).toBeOnTheScreen();
    expect(screen.queryByText(/Anything Streetcar should weigh/)).toBeNull();
    expect(screen.getByText("Nothing is read until you agree on the next step.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Next: upload your transcript" })).toBeOnTheScreen();
  });

  test("step two checks Profile in the strip and marks Transcript, in the same frame", async () => {
    // Act
    await openUpload();

    // Assert
    expect(screen.getByTestId("pastel-background", HIDDEN)).toBeOnTheScreen();
    expect(stepState(1, "Profile")).toEqual({ selected: false, checked: true });
    expect(stepState(2, "Transcript")).toEqual({ selected: true, checked: false });
    expect(screen.getByText("Step two")).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^walk-\d$/)).toHaveLength(1);
    expect(screen.getByLabelText("Sign in to Tulane's student records., now")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "What is FERPA?" })).toBeOnTheScreen();
    expect(screen.queryByText(/fingerprint/i)).toBeNull();
  });

  test("What is FERPA? is a full-height sheet whose first control is the new consent line", async () => {
    // Arrange
    await openUpload();

    // Act
    await fireEvent.press(screen.getByRole("link", { name: "What is FERPA?" }));

    // Assert
    expect(await screen.findByText("FERPA, briefly")).toBeOnTheScreen();
    expect(screen.getByTestId("sheet").props.presentationStyle).toBe("pageSheet");
    const controls = screen.getAllByTestId("ferpa-control");
    expect(controls[0]).toHaveTextContent(/^\W*You control what is shared\. Nothing is read until you agree\.$/);
    expect(controls[1]).toHaveTextContent(/^\W*Every lookup is written to an audit trail you can read: who opened your record, when, and why\.$/);
    expect(controls).toHaveLength(4);
    expect(screen.queryByText(/Revoke\s+access/)).toBeNull();
  });

  test("checking the courses, Save stays pinned below the slip while the list scrolls", async () => {
    // Arrange
    picked();
    await openUpload({ "POST /me/transcript": json({ courses: READ, terms: TERMS }) });
    await agree();

    // Act
    await choose();
    await screen.findByRole("header", { name: "Check your courses" });

    // Assert
    expect(screen.getByRole("button", { name: "Save 4 courses" })).toBeOnTheScreen();
    expect(within(screen.getByTestId("transfer-slip")).queryByRole("button", { name: "Save 4 courses" })).toBeNull();
    expect(within(screen.getByTestId("transfer-slip")).getAllByRole("button", { name: /^Remove / })).toHaveLength(4);
    expect(screen.getByLabelText("Check each course, then save., now")).toBeOnTheScreen();
  });

  test("the transcript as read comes first, then what happens next, with Issue my ticket and no sample figure", async () => {
    // Act
    await toTranscript();

    // Assert
    expect(screen.getByText("Your unofficial transcript")).toBeOnTheScreen();
    expect(screen.getByText("Once your ticket is issued, this stays current on its own.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Issue my ticket" })).toBeEnabled();
    expect(screen.getByText("You control what is shared. Nothing is read until you agree.")).toBeOnTheScreen();
    expect(screen.queryByText(/1,204/)).toBeNull();
    expect(screen.queryByText(/Revoke\s+access/)).toBeNull();
    expect(screen.queryByText(/fingerprint/i)).toBeNull();
  });

  test("Issue my ticket opens the pastel scan, its card on the student's own record, the strip all checked", async () => {
    // Arrange
    await toTranscript();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Issue my ticket" }));
    await advance(0);

    // Assert
    expect(screen.getByTestId("pastel-background", HIDDEN)).toBeOnTheScreen();
    expect(screen.getByText("Your ticket is ready")).toBeOnTheScreen();
    expect(stepState(3, "Ticket")).toEqual({ selected: false, checked: true });
    /* 10 credits earned (the course in progress left out) and a 3.57 over the courses read: the student's own, not the fixture's */
    expect(screen.getByLabelText("Reading your transcript, done. 10 credits · GPA 3.57")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Investment Banking Analyst." })).toBeOnTheScreen();
    expect(screen.queryByText(/fingerprint/i)).toBeNull();
  });
});

describe("transcript only (Update past courses)", () => {
  const RETURN = "/student/courses?term=202510&tab=schedule";

  test("an onboarded student opens on step two, saves the courses, and goes back with no scan", async () => {
    // Arrange
    picked();
    const fetchMock = mockApi({
      "GET /students/morgan": json(MORGAN),
      "POST /me/transcript": json({ courses: READ, terms: TERMS }),
      "PUT /me/completed-courses": json(READ.map((c) => ({ ...c, inCatalogue: true }))),
    });
    await renderApp({ session: STUDENT, url: `/onboarding?step=transcript&return=${encodeURIComponent(RETURN)}` });
    await screen.findByRole("header", { name: "Show us your transcript." });
    expect(screen.queryByRole("header", { name: "Load your student profile" })).toBeNull();
    await agree();
    await choose();

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Save 4 courses" }));
    await advance(0);

    // Assert
    expect(callTo(fetchMock, "PUT", "/me/completed-courses")).toBeDefined();
    expect(screen).toHavePathname("/student/courses");
    expect(screen).toHaveSearchParams({ term: "202510", tab: "schedule" });
    expect(screen.queryByText("Hold still, Morgan.")).toBeNull();
    expect(callTo(fetchMock, "POST", "/students/morgan/fingerprint")).toBeUndefined();
  });

  test.each([["//evil.example/path"], ["https://evil.example"], ["student"]])(
    "a return of %s is not followed: the student goes to /student",
    async (target) => {
      // Arrange
      picked();
      mockApi({
        "GET /students/morgan": json(MORGAN),
        "POST /me/transcript": json({ courses: READ, terms: TERMS }),
        "PUT /me/completed-courses": json(READ.map((c) => ({ ...c, inCatalogue: true }))),
      });
      await renderApp({ session: STUDENT, url: `/onboarding?step=transcript&return=${encodeURIComponent(target)}` });
      await screen.findByRole("header", { name: "Show us your transcript." });
      await agree();
      await choose();

      // Act
      await fireEvent.press(await screen.findByRole("button", { name: "Save 4 courses" }));
      await advance(0);

      // Assert
      expect(screen).toHavePathname("/student");
    },
  );
});

describe("a term's GPA", () => {
  test("is credit-weighted on the 4.0 scale and skips W, S, P, IP, blank, in-progress and transfer courses", () => {
    // Arrange
    const courses = [
      course("AAAA 1000", "Fall 2024", { grade: "A-", credits: 3 }),
      course("BBBB 1000", "Fall 2024", { grade: "C+", credits: 1 }),
      course("CCCC 1000", "Fall 2024", { grade: "W" }),
      course("DDDD 1000", "Fall 2024", { grade: "P" }),
      course("SSSS 1000", "Fall 2024", { grade: "S" }),
      course("EEEE 1000", "Fall 2024", { grade: "IP" }),
      course("FFFF 1000", "Fall 2024", { grade: null }),
      course("GGGG 1000", "Fall 2024", { grade: "A", status: "IN_PROGRESS" }),
      course("HHHH 1000", "Fall 2024", { grade: "A", status: "TRANSFER" }),
    ];

    // Act
    const gpa = termGpa(courses);

    // Assert
    expect(gpa).toBeCloseTo((3.67 * 3 + 2.33 * 1) / 4, 6);
  });

  test("counts an F as zero and is null when nothing is graded", () => {
    // Act and Assert
    expect(termGpa([course("AAAA 1000", "Fall 2024", { grade: "F" }), course("BBBB 1000", "Fall 2024")])).toBe(2);
    expect(termGpa([course("AAAA 1000", "Fall 2024", { grade: "P" })])).toBeNull();
  });
});
