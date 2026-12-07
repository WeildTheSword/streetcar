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

/**
 * Sends a request to the API and returns its parsed JSON, or null for 204.
 * `body`, when given, is sent as JSON. `form`, a FormData, is sent as multipart
 * instead, with no Content-Type of ours so the browser sets it with the boundary.
 * The signed-in user's token, if any, is attached as a Bearer header.
 */
export async function request(path, { method = "GET", body, form } = {}) {
  const json = body !== undefined && form === undefined;
  // A slow request flags the server as waking up until it settles.
  const finish = startRequest();
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: headersFor(json),
      body: form ?? (json ? JSON.stringify(body) : undefined),
    });
  } catch (error) {
    throw new NetworkError(error);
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
