import {
  FALLBACK_ADVISOR_DASHBOARD,
  FALLBACK_STUDENT,
} from "@/data/fallback";
import { setLive } from "./connectionStatus";
import { HttpError, request as send } from "./httpClient";

/** Thrown when the API answered but rejected the request. `serverMessage` is its explanation, if it gave one. */
export class ApiError extends Error {
  constructor(status, message, serverMessage) {
    super(message);
    this.status = status;
    this.serverMessage = serverMessage;
  }
}

async function request(path, options) {
  try {
    const data = await send(path, options);
    // Tells ConnectionNotice whether the demo is on live data or the fixtures.
    setLive(true);
    return data;
  } catch (error) {
    if (error instanceof HttpError) {
      throw new ApiError(error.status, error.message, error.body?.message);
    }
    throw error;
  }
}

/**
 * Runs `call`, falling back to local fixtures only when the backend is
 * unreachable. A rejection the API actually returned (a bad password, say)
 * is rethrown so the UI still reports it.
 */
async function withFallback(call, fallback) {
  try {
    return await call();
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    setLive(false);
    return fallback();
  }
}

/* Runs `call`, and when the API cannot be reached tells ConnectionNotice so
   before passing the failure on. */
async function live(call) {
  try {
    return await call();
  } catch (error) {
    if (!(error instanceof ApiError)) setLive(false);
    throw error;
  }
}

// Onboarding lives on the server, but the fallback path needs somewhere to
// remember that the fingerprint was completed.
let offlineOnboarded = false;

/**
 * Signs in through the API. There is no offline sign-in: an account only
 * exists on the server, so an unreachable server is an error, not a guest pass.
 */
export function signIn(email, password) {
  return live(() =>
    request("/auth/login", {
      method: "POST",
      body: { email, password },
    }),
  );
}

/** Creates an account through the API; like signIn, never offline. */
export function signUp({ name, email, password, role }) {
  return live(() =>
    request("/auth/signup", {
      method: "POST",
      body: { name, email, password, role },
    }),
  );
}

/**
 * Who the current token belongs to: role and profile. It has no offline
 * fallback, because a token the API has not vouched for must not sign anyone in.
 */
export function fetchSession() {
  return request("/auth/me");
}

export function fetchStudent(id) {
  return withFallback(
    () => request(`/students/${id}`),
    () => ({ ...FALLBACK_STUDENT, onboarded: offlineOnboarded }),
  );
}

export function completeFingerprint(id) {
  return withFallback(
    () => request(`/students/${id}/fingerprint`, { method: "POST" }),
    () => {
      offlineOnboarded = true;
      return { ...FALLBACK_STUDENT, onboarded: true };
    },
  );
}

export function fetchAdvisorDashboard(id) {
  return withFallback(
    () => request(`/advisors/${id}/dashboard`),
    () => FALLBACK_ADVISOR_DASHBOARD,
  );
}

