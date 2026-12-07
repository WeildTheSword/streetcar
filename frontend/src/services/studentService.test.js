import { afterEach, describe, expect, test, vi } from "vitest";
import {
  addToSchedule,
  addWeeklyAction,
  removeWeeklyAction,
  createApplication,
  deleteApplication,
  fetchApplications,
  fetchCompletedCourses,
  fetchGoal,
  fetchSchedule,
  fetchMyAlumni,
  fetchMyAppointments,
  fetchOnboarding,
  fetchResume,
  fetchSummary,
  readTranscript,
  fetchStructuredResume,
  uploadResumePdf,
  removeStructuredResume,
  fetchStudentResume,
  removeFromSchedule,
  saveCompletedCourses,
  saveGoal,
  saveOnboarding,
  saveResume,
  setWeeklyAction,
  startConversation,
  updateApplication,
  fetchConcerns,
  saveConcerns,
  fetchVoiceAvailability,
  proposeConcernsFromVoice,
} from "./studentService";
import {
  fetchHiringTrends,
  fetchLogs,
  fetchOutcomes,
  fetchPerformance,
  fetchStudentReports,
} from "./advisorService";

const respond = (status, body) =>
  vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => (body === undefined ? Promise.reject(new Error("no body")) : Promise.resolve(body)),
  });
const unreachable = () => vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));

const sent = (fetchMock) => {
  const [url, init] = fetchMock.mock.calls[0];
  return { path: new URL(url).pathname, method: init.method, body: init.body && JSON.parse(init.body) };
};

afterEach(() => vi.unstubAllGlobals());

describe("studentService through the HTTP client", () => {
  test.each([
    ["fetchSummary", fetchSummary, [], "GET", "/me/summary", undefined],
    ["fetchMyAppointments", fetchMyAppointments, [], "GET", "/me/appointments", undefined],
    ["fetchMyAlumni", fetchMyAlumni, [], "GET", "/me/alumni", undefined],
    ["startConversation", startConversation, [11, "Hello"], "POST", "/me/alumni/11/conversations", { message: "Hello" }],
    ["fetchApplications", fetchApplications, [], "GET", "/me/applications", undefined],
    ["createApplication", createApplication, [{ company: "Lazard" }], "POST", "/me/applications", { company: "Lazard" }],
    ["updateApplication", updateApplication, [4, { company: "Lazard" }], "PUT", "/me/applications/4", { company: "Lazard" }],
    ["deleteApplication", deleteApplication, [4], "DELETE", "/me/applications/4", undefined],
    ["fetchResume", fetchResume, [], "GET", "/me/resume", undefined],
    ["saveResume", saveResume, [{ headline: "Hi" }], "PUT", "/me/resume", { headline: "Hi" }],
    ["setWeeklyAction", setWeeklyAction, ["reply-to-sarah", true], "PUT", "/me/weekly-actions/reply-to-sarah", { done: true }],
    ["addWeeklyAction", addWeeklyAction, [{ title: "Call", due: "Fri" }], "POST", "/me/weekly-actions", { title: "Call", due: "Fri" }],
    ["removeWeeklyAction", removeWeeklyAction, ["c-7"], "DELETE", "/me/weekly-actions/c-7", undefined],
    ["fetchOnboarding", fetchOnboarding, [], "GET", "/me/onboarding", undefined],
    ["fetchConcerns", fetchConcerns, [], "GET", "/me/concerns", undefined],
    ["saveConcerns", saveConcerns, [[{ title: "Rent", detail: "High." }]], "PUT", "/me/concerns",
      { concerns: [{ title: "Rent", detail: "High." }] }],
    ["fetchVoiceAvailability", fetchVoiceAvailability, [], "GET", "/me/voice", undefined],
    ["saveOnboarding", saveOnboarding, [{ major: "Finance" }], "PUT", "/me/onboarding", { major: "Finance" }],
    ["fetchSchedule", fetchSchedule, [], "GET", "/me/schedule", undefined],
    ["addToSchedule", addToSchedule, [{ code: "FINE 4170" }], "POST", "/me/schedule", { code: "FINE 4170" }],
    ["removeFromSchedule", removeFromSchedule, ["66626"], "DELETE", "/me/schedule/66626", undefined],
    ["fetchCompletedCourses", fetchCompletedCourses, [], "GET", "/me/completed-courses", undefined],
    ["saveCompletedCourses", saveCompletedCourses, [[{ code: "FINE 3010" }]], "PUT", "/me/completed-courses", [{ code: "FINE 3010" }]],
    ["fetchGoal", fetchGoal, [], "GET", "/me/goal", undefined],
    ["saveGoal", saveGoal, [{ targetRole: "Investment Banker" }], "PUT", "/me/goal", { targetRole: "Investment Banker" }],
  ])("%s calls %s %s", async (_name, fn, args, method, path, body) => {
    // Arrange
    const fetchMock = respond(200, { ok: true });
    vi.stubGlobal("fetch", fetchMock);

    // Act
    const result = await fn(...args);

    // Assert
    expect(result).toEqual({ ok: true });
    expect(sent(fetchMock)).toEqual({ path, method, body });
  });

  test("a conflict passes the server's message through", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(409, { message: "You are already talking to Sarah Kim." }));

    // Act + Assert
    await expect(startConversation(10, "Hi")).rejects.toThrow("You are already talking to Sarah Kim.");
  });

  test("an error with no message falls back to a generic one", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(500));

    // Act + Assert
    await expect(saveResume({})).rejects.toThrow("Unable to save your resume. Please try again.");
  });

  test("an unreachable API gives a readable message", async () => {
    // Arrange
    vi.stubGlobal("fetch", unreachable());

    // Act + Assert
    await expect(fetchApplications()).rejects.toThrow("Unable to reach the server.");
  });

  test("readTranscript posts the PDF as multipart with the student's consent", async () => {
    // Arrange
    const fetchMock = respond(200, { courses: [], terms: [] });
    vi.stubGlobal("fetch", fetchMock);
    const pdf = new File(["%PDF-1.7"], "transcript.pdf", { type: "application/pdf" });

    // Act
    const result = await readTranscript(pdf);

    // Assert
    const [url, init] = fetchMock.mock.calls[0];
    expect(result).toEqual({ courses: [], terms: [] });
    expect(new URL(url).pathname).toBe("/me/transcript");
    expect(init.method).toBe("POST");
    expect(init.headers).toBeUndefined();
    expect(init.body.get("consent")).toBe("true");
    expect(init.body.get("file").name).toBe("transcript.pdf");
  });

  test("a transcript refused without a message gets the plain message for its status", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(503));
    const pdf = new File(["%PDF-1.7"], "transcript.pdf", { type: "application/pdf" });

    // Act + Assert
    await expect(readTranscript(pdf)).rejects.toThrow("Reading transcripts is not set up on this server.");
  });

  test("a transcript refused with the server's message passes it through", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(422, { message: "That PDF does not look like an unofficial transcript." }));
    const pdf = new File(["%PDF-1.7"], "transcript.pdf", { type: "application/pdf" });

    // Act + Assert
    await expect(readTranscript(pdf)).rejects.toThrow("That PDF does not look like an unofficial transcript.");
  });

  test("a delete's 204 resolves to null", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(204));

    // Act
    const result = await deleteApplication(4);

    // Assert
    expect(result).toBeNull();
  });
});

describe("advisorService insight endpoints through the HTTP client", () => {
  test.each([
    ["fetchHiringTrends", fetchHiringTrends, "/advisor/insights/hiring"],
    ["fetchPerformance", fetchPerformance, "/advisor/insights/performance"],
    ["fetchOutcomes", fetchOutcomes, "/advisor/insights/outcomes"],
    ["fetchStudentReports", fetchStudentReports, "/advisor/reports/students"],
    ["fetchLogs", fetchLogs, "/advisor/logs"],
  ])("%s reads %s", async (_name, fn, path) => {
    // Arrange
    const fetchMock = respond(200, []);
    vi.stubGlobal("fetch", fetchMock);

    // Act
    const result = await fn();

    // Assert
    expect(result).toEqual([]);
    expect(sent(fetchMock)).toEqual({ path, method: "GET", body: undefined });
  });

  test("a forbidden response passes the server's message through", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(403, { message: "Forbidden" }));

    // Act + Assert
    await expect(fetchLogs()).rejects.toThrow("Forbidden");
  });

  test("an error with no message falls back to a generic one", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(500));

    // Act + Assert
    await expect(fetchOutcomes()).rejects.toThrow("Unable to load outcomes. Please try again.");
  });

  test("the structured resume is read, uploaded with consent, removed and opened by student id", async () => {
    // Arrange
    const reading = { header: { name: "Morgan", contactLine: "" }, sections: [] };
    const pdf = new File(["%PDF-1.7"], "resume.pdf", { type: "application/pdf" });

    // Act and Assert
    let fetchMock = respond(200, reading);
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchStructuredResume()).toEqual(reading);
    expect(sent(fetchMock)).toMatchObject({ path: "/me/resume/structured", method: "GET" });

    fetchMock = respond(204);
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchStructuredResume()).toBeNull();

    fetchMock = respond(200, reading);
    vi.stubGlobal("fetch", fetchMock);
    await uploadResumePdf(pdf);
    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(url).pathname).toBe("/me/resume/pdf");
    expect(init.method).toBe("POST");
    expect(init.body.get("consent")).toBe("true");
    expect(init.body.get("file").name).toBe("resume.pdf");

    fetchMock = respond(204);
    vi.stubGlobal("fetch", fetchMock);
    await removeStructuredResume();
    expect(sent(fetchMock)).toMatchObject({ path: "/me/resume/structured", method: "DELETE" });

    fetchMock = respond(200, reading);
    vi.stubGlobal("fetch", fetchMock);
    await fetchStudentResume(7);
    expect(sent(fetchMock)).toMatchObject({ path: "/resumes/7", method: "GET" });
  });

  test("a resume refused without a message gets the plain message for its status", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(422));
    const pdf = new File(["%PDF-1.7"], "resume.pdf", { type: "application/pdf" });

    // Act and Assert
    await expect(uploadResumePdf(pdf)).rejects.toThrow("That file does not look like a resume.");
  });

  test("a recording is posted as a WAV file named concerns.wav, and a refusal gets the message for its status", async () => {
    // Arrange
    const wav = new Blob(["RIFF"], { type: "audio/wav" });
    const fetchMock = respond(200, { transcript: "t", concerns: [] });
    vi.stubGlobal("fetch", fetchMock);

    // Act
    await proposeConcernsFromVoice(wav);

    // Assert
    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(url).pathname).toBe("/me/voice/concerns");
    expect(init.method).toBe("POST");
    expect(init.body.get("file").name).toBe("concerns.wav");
    vi.stubGlobal("fetch", respond(415));
    await expect(proposeConcernsFromVoice(wav)).rejects.toThrow(
      "This server cannot take that kind of recording. Please type your concerns instead.",
    );
    vi.stubGlobal("fetch", respond(422, { message: "From the server." }));
    await expect(proposeConcernsFromVoice(wav)).rejects.toThrow("From the server.");
  });
});
