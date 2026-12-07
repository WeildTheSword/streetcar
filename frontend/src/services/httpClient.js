// The one place the frontend talks to `fetch`. Every service module calls
// `request` instead, so the API address, JSON encoding and response parsing
// live here and nowhere else.
//
// The base URL comes from VITE_API_URL and falls back to localhost:8080, which
// must stay in sync with backend/.../config/CorsConfig.java.
import { startRequest } from "./connectionStatus";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

/** The API answered, but with an error status. `body` is its JSON, or {} if it had none. */
export class HttpError extends Error {
  constructor(status, body) {
    super(`Request failed: ${status}`);
    this.status = status;
    this.body = body;
  }
}

/** The API could not be reached at all. */
export class NetworkError extends Error {
  constructor(cause) {
    super("Unable to reach the server.");
    this.cause = cause;
  }
}

// The signed-in user's JWT. AuthProvider sets it on sign-in and clears it on
// sign-out, so every request below carries it without each service asking.
let authToken = null;

/** Sets the token sent as `Authorization: Bearer`, or stops sending one when given null. */
export function setAuthToken(token) {
  authToken = token || null;
}

/** The token now being sent, for the one caller that cannot go through `request`: the chat stream. */
export function getAuthToken() {
  return authToken;
}

function headersFor(json) {
  const headers = {};
  if (json) headers["Content-Type"] = "application/json";
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  return Object.keys(headers).length > 0 ? headers : undefined;
}

let unauthorizedListener = () => {};

/** Registers who to tell when the API rejects the session. Returns a function that unregisters it. */
export function onUnauthorized(listener) {
  unauthorizedListener = listener;
  return () => {
    unauthorizedListener = () => {};
  };
}

/** How long one request may wait for an answer before it is given up on and, for a GET, sent again. */
export const REQUEST_TIMEOUT_MS = 20_000;
/** An upload is read by the server before it answers, so it is given longer. */
export const UPLOAD_TIMEOUT_MS = 120_000;
/**
 * How long a GET keeps being sent again while the server does not answer at all.
 * Render's free plan sleeps when idle and a cold start has taken close to three minutes.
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

/** One try at the network: a timeout or a network failure becomes a NetworkError, any answer is returned. */
async function attempt(path, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${API_URL}${path}`, { ...init, signal: controller.signal });
  } catch (error) {
    throw new NetworkError(error);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sends the request, and while the server does not answer at all (a timeout or a
 * network error, never an HTTP status) sends a GET again with a growing pause, until
 * the wake budget is spent. Other methods are sent once: they may have taken effect.
 */
async function send(path, init, { timeoutMs, retry }) {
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

/**
 * Sends a request to the API and returns its parsed JSON, or null for 204.
 * `body`, when given, is sent as JSON. `form`, a FormData, is sent as multipart
 * instead, with no Content-Type of ours so the browser sets it with the boundary.
 * The signed-in user's token, if any, is attached as a Bearer header.
 * A request unanswered after `timeoutMs` is abandoned; a GET is then retried (see `send`).
 */
export async function request(path, { method = "GET", body, form, timeoutMs } = {}) {
  const json = body !== undefined && form === undefined;
  // One slow-request timer for the whole of it, retries included, so the UI says "waking" throughout.
  const finish = startRequest();
  let response;
  try {
    response = await send(
      path,
      {
        method,
        headers: headersFor(json),
        body: form ?? (json ? JSON.stringify(body) : undefined),
      },
      {
        timeoutMs: timeoutMs ?? (form ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS),
        retry: method === "GET",
      },
    );
  } finally {
    finish();
  }
  if (!response.ok) {
    // A 401 from /auth/ is a wrong password, not an expired session.
    if (response.status === 401 && !path.startsWith("/auth/")) {
      unauthorizedListener();
    }
    const errorBody = await response.json().catch(() => ({}));
    throw new HttpError(response.status, errorBody);
  }
  return response.status === 204 ? null : response.json();
}
