// The one place the app talks to `fetch`. Mirrors frontend/src/services/httpClient.js.
//
// The base URL comes from EXPO_PUBLIC_API_URL in mobile/.env. Native apps are
// not subject to CORS, so the deployed API needs no change to accept them.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "").replace(/\/+$/, "");

// Render's free plan sleeps when idle and takes up to a minute to wake.
const TIMEOUT_MS = 75_000;
// Reading a degree audit adds up to a minute on the server, on top of a possible wake-up.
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

/** Sends a request and returns its parsed JSON, or null for 204. `body` is sent as JSON;
 *  `form` (a FormData) is sent as multipart, and fetch sets its Content-Type with the boundary. */
export async function request(path, { method = "GET", body, form, timeoutMs = TIMEOUT_MS } = {}) {
  if (!API_URL) {
    throw new ApiError(0, "No API address is set. Add EXPO_PUBLIC_API_URL to mobile/.env.");
  }
  const headers = {};
  if (body !== undefined && !form) headers["Content-Type"] = "application/json";
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
      signal: controller.signal,
    });
  } catch {
    /* most often the API asleep on Render's free plan, which takes up
       to a minute to wake; otherwise the phone is offline */
    throw new ApiError(0, "The server is not answering yet. It may be waking up, which can take up to a minute: try again in a moment, or check your connection.");
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    // A 401 from /auth/ is a wrong password, not an expired session.
    if (response.status === 401 && !path.startsWith("/auth/")) onUnauthorized();
    const data = await response.json().catch(() => ({}));
    throw new ApiError(response.status, data.message || `Request failed (${response.status}).`);
  }
  return response.status === 204 ? null : response.json();
}

export const api = {
  signIn: (email, password) =>
    request("/auth/login", { method: "POST", body: { email: email.trim(), password } }),
  me: () => request("/auth/me"),
  student: (id) => request(`/students/${id}`),
  advisorDashboard: (id) => request(`/advisors/${id}/dashboard`),
  courses: () => request("/courses"),
  catalog: (q = "", limit = 50) =>
    request(`/catalog?q=${encodeURIComponent(q.trim())}&limit=${limit}`),
  submissions: () => request("/submissions"),
  submission: (id) => request(`/submissions/${id}`),
  createSubmission: (values) => request("/submissions", { method: "POST", body: values }),
  updateSubmission: (id, values) => request(`/submissions/${id}`, { method: "PUT", body: values }),
  /** Sends the PDF at file.uri to be read. Returns {courses}; nothing is saved by this call. */
  degreeAudit: (file) => {
    const form = new FormData();
    form.append("file", { uri: file.uri, name: file.name || "degree-audit.pdf", type: "application/pdf" });
    form.append("consent", "true");
    return request("/me/degree-audit", { method: "POST", form, timeoutMs: AUDIT_TIMEOUT_MS });
  },
  completedCourses: () => request("/me/completed-courses"),
  saveCompletedCourses: (list) => request("/me/completed-courses", { method: "PUT", body: list }),
  deleteSubmission: (id) => request(`/submissions/${id}`, { method: "DELETE" }),
};
