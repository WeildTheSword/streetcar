// The one place the app talks to `fetch`. Mirrors frontend/src/services/httpClient.js.
//
// The base URL comes from EXPO_PUBLIC_API_URL in mobile/.env. Native apps are
// not subject to CORS, so the deployed API needs no change to accept them.
import { File } from "expo-file-system";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "").replace(/\/+$/, "");

/** How long one request may wait for an answer before it is given up on and, for a GET, sent again. */
export const REQUEST_TIMEOUT_MS = 20_000;
/**
 * How long a GET keeps being sent again while the server does not answer at all.
 * Render's free plan sleeps when idle, and a cold start has taken close to three minutes.
 */
export const WAKE_BUDGET_MS = 180_000;
const RETRY_FIRST_MS = 2000;
const RETRY_CAP_MS = 10_000;

let wakeBudgetMs = WAKE_BUDGET_MS;

/** Sets how long a GET is retried. For tests, which would otherwise wait out the real three minutes. */
export function setWakeBudget(ms) {
  wakeBudgetMs = ms;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const NOT_ANSWERING =
  "The server is not answering yet. It may be waking up, which can take up to three minutes: try again in a moment, or check your connection.";
// Reading a degree audit or transcript adds up to a minute on the server, on top of a possible wake-up.
const AUDIT_TIMEOUT_MS = 180_000;

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let authToken = null;
let onUnauthorized = () => {};

export function setAuthToken(token) {
  authToken = token || null;
}

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

/** One try at the network: a timeout or a network failure becomes an ApiError, any answer is returned. */
async function attempt(path, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${API_URL}${path}`, { ...init, signal: controller.signal });
  } catch {
    throw new ApiError(0, NOT_ANSWERING);
  } finally {
    clearTimeout(timer);
  }
}

/** Sends the request; while the server does not answer at all, a GET is sent again with a growing
 *  pause until the wake budget is spent. Other methods are sent once, as they may have taken effect. */
async function send(path, init, timeoutMs, retry) {
  const deadline = Date.now() + wakeBudgetMs;
  let pause = RETRY_FIRST_MS;
  for (;;) {
    try {
      return await attempt(path, init, timeoutMs);
    } catch (error) {
      if (!retry || Date.now() + pause >= deadline) throw error;
    }
    await sleep(pause);
    pause = Math.min(pause * 2, RETRY_CAP_MS);
  }
}

/** Sends a request and returns its parsed JSON, or null for 204. `body` is sent as JSON;
 *  `form` (a FormData) is sent as multipart, and fetch sets its Content-Type with the boundary. */
export async function request(path, { method = "GET", body, form, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  if (!API_URL) {
    throw new ApiError(0, "No API address is set. Add EXPO_PUBLIC_API_URL to mobile/.env.");
  }
  const headers = {};
  if (body !== undefined && !form) headers["Content-Type"] = "application/json";
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const init = {
    method,
    headers,
    body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
  };
  const response = await send(path, init, timeoutMs, method === "GET");

  if (!response.ok) {
    // A 401 from /auth/ is a wrong password, not an expired session.
    if (response.status === 401 && !path.startsWith("/auth/")) onUnauthorized();
    const data = await response.json().catch(() => ({}));
    throw new ApiError(response.status, data.message || `Request failed (${response.status}).`);
  }
  return response.status === 204 ? null : response.json();
}

/** Posts a PDF to be read, with the student's consent, and returns {courses}. */
function readPdf(path, file, fallbackName) {
  const form = new FormData();
  /* The app's fetch is Expo's (expo/fetch), which sends a local file only as an expo-file-system
     File. React Native's older { uri, name, type } object makes it throw before anything is sent. */
  const pdf = new File(file.uri);
  form.append("file", pdf, file.name || fallbackName);
  form.append("consent", "true");
  return request(path, { method: "POST", form, timeoutMs: AUDIT_TIMEOUT_MS });
}

/** Posts a recording to be turned into proposed concerns. Nothing is saved by it, and the server keeps no audio. */
function sendRecording(uri, name) {
  const form = new FormData();
  /* an expo-file-system File, for the same reason as readPdf */
  form.append("file", new File(uri), name);
  return request("/me/voice/concerns", { method: "POST", form, timeoutMs: AUDIT_TIMEOUT_MS });
}

export const api = {
  signIn: (email, password) =>
    request("/auth/login", { method: "POST", body: { email: email.trim(), password } }),
  me: () => request("/auth/me"),
  student: (id) => request(`/students/${id}`),
  /** The "this week" list: tick one (the updated list comes back), add one of your own, remove one of your own. */
  setWeeklyAction: (key, done) => request(`/me/weekly-actions/${encodeURIComponent(key)}`, { method: "PUT", body: { done } }),
  addWeeklyAction: (action) => request("/me/weekly-actions", { method: "POST", body: action }),
  removeWeeklyAction: (key) => request(`/me/weekly-actions/${encodeURIComponent(key)}`, { method: "DELETE" }),
  advisorDashboard: (id) => request(`/advisors/${id}/dashboard`),
  courses: () => request("/courses"),
  /* `term` is a Tulane term code; without one the server gives Fall 2026 */
  catalog: (q = "", limit = 50, term) =>
    request(`/catalog?q=${encodeURIComponent(q.trim())}&limit=${limit}${term ? `&term=${encodeURIComponent(term)}` : ""}`),
  submissions: () => request("/submissions"),
  submission: (id) => request(`/submissions/${id}`),
  createSubmission: (values) => request("/submissions", { method: "POST", body: values }),
  updateSubmission: (id, values) => request(`/submissions/${id}`, { method: "PUT", body: values }),
  /** Sends the degree audit PDF at file.uri to be read. Returns {courses}; nothing is saved by this call. */
  degreeAudit: (file) => readPdf("/me/degree-audit", file, "degree-audit.pdf"),
  /** The same for an unofficial transcript PDF (onboarding); the server's messages name the transcript. */
  transcript: (file) => readPdf("/me/transcript", file, "unofficial-transcript.pdf"),
  completedCourses: () => request("/me/completed-courses"),
  saveCompletedCourses: (list) => request("/me/completed-courses", { method: "PUT", body: list }),
  deleteSubmission: (id) => request(`/submissions/${id}`, { method: "DELETE" }),

  /* sign-up, onboarding and the demo, as frontend/src/services/api.js */
  /* no role: the API makes an advisor only for an email on its reserved list */
  signUp: ({ name, email, password }) =>
    request("/auth/signup", { method: "POST", body: { name: name.trim(), email: email.trim(), password } }),
  completeFingerprint: (id) => request(`/students/${id}/fingerprint`, { method: "POST" }),
  account: () => request("/account"),

  /* the signed-in student, as frontend/src/services/studentService.js */
  summary: () => request("/me/summary"),
  myAppointments: () => request("/me/appointments"),
  myAlumni: () => request("/me/alumni"),
  startConversation: (alumId, message) =>
    request(`/me/alumni/${alumId}/conversations`, { method: "POST", body: { message } }),
  applications: () => request("/me/applications"),
  createApplication: (application) => request("/me/applications", { method: "POST", body: application }),
  updateApplication: (id, application) => request(`/me/applications/${id}`, { method: "PUT", body: application }),
  deleteApplication: (id) => request(`/me/applications/${id}`, { method: "DELETE" }),
  resume: () => request("/me/resume"),
  saveResume: (resume) => request("/me/resume", { method: "PUT", body: resume }),
  /* the resume read from a PDF: null (204) until one is uploaded; the upload reads it and saves it */
  structuredResume: () => request("/me/resume/structured"),
  uploadResume: (file) => readPdf("/me/resume/pdf", file, "resume.pdf"),
  /* a student's resume read from a PDF as the signed-in student, advisor or alum may open it: null (204) when none */
  studentResume: (studentId) => request(`/resumes/${studentId}`),
  removeStructuredResume: () => request("/me/resume/structured", { method: "DELETE" }),
  /* the hearted schedule: one entry added or removed at a time, so two tabs never overwrite each other */
  /* what is on the student's mind: their own saved concerns, and the voice summary that proposes them */
  concerns: () => request("/me/concerns"),
  saveConcerns: (concerns) => request("/me/concerns", { method: "PUT", body: { concerns } }),
  voice: () => request("/me/voice"),
  summarizeRecording: (uri, name) => sendRecording(uri, name),

  schedule: () => request("/me/schedule"),
  saveToSchedule: (entry) => request("/me/schedule", { method: "POST", body: entry }),
  removeFromSchedule: (entryKey) => request(`/me/schedule/${encodeURIComponent(entryKey)}`, { method: "DELETE" }),
  /* the other students with each of these sections saved, keyed by crn or course code:
     {key: {total, people: [{name, initials, character}]}}; at most 60 keys a request */
  classmates: (keys) => request(`/me/classmates?keys=${keys.map(encodeURIComponent).join(",")}`),
  /* null (204) until the student chooses a goal */
  goal: () => request("/me/goal"),
  saveGoal: (goal) => request("/me/goal", { method: "PUT", body: goal }),
  /* the first onboarding step's answers, {major, expectedGraduation, careerGoal, focus}: null (204) until saved */
  onboarding: () => request("/me/onboarding"),
  saveOnboarding: (answers) => request("/me/onboarding", { method: "PUT", body: answers }),
  /* the person the user made at sign-up, {peepId, skin, clothes}: null (204) until they have made one */
  character: () => request("/me/character"),
  saveCharacter: (character) => request("/me/character", { method: "PUT", body: character }),
  /* the huddle of the appointment under way, for a student or an advisor (SCRUM-163):
     {appointmentId, startsAt, endsAt, you, with}, or null (204) when none is under way */
  huddle: () => request("/me/huddle"),
  joinHuddle: () => request("/me/huddle/join", { method: "POST" }),
  leaveHuddle: () => request("/me/huddle/leave", { method: "POST" }),

  /* the signed-in advisor, as frontend/src/services/advisorService.js */
  advisorStudents: () => request("/advisor/students"),
  advisorStudent: (id) => request(`/advisor/students/${id}`),
  advisorAppointments: () => request("/advisor/appointments"),
  createAppointment: (appointment) => request("/advisor/appointments", { method: "POST", body: appointment }),
  cancelAppointment: (id) => request(`/advisor/appointments/${id}`, { method: "DELETE" }),
  /* a huddle with anyone, student or alum, now: the Huddle, or 409 while another session is under way */
  startHuddle: (userId) => request("/advisor/huddles", { method: "POST", body: { userId } }),
  /* the wrap-up: {finished, next}, next being the follow-up session booked with it, or null */
  finishAppointment: (id, { tags, notes = null, nextStartsAt = null, nextTags = null }) =>
    request(`/advisor/appointments/${id}/finish`, { method: "POST", body: { tags, notes, nextStartsAt, nextTags } }),
  advisorAlumni: () => request("/advisor/alumni"),
  hiringTrends: () => request("/advisor/insights/hiring"),
  performance: () => request("/advisor/insights/performance"),
  outcomes: () => request("/advisor/insights/outcomes"),
  studentReports: () => request("/advisor/reports/students"),
  logs: () => request("/advisor/logs"),
};
