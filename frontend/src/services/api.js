import {
  FALLBACK_ADVISOR_DASHBOARD,
  FALLBACK_STUDENT,
  FALLBACK_USERS,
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

// Onboarding lives on the server, but the fallback path needs somewhere to
// remember that the fingerprint was completed.
let offlineOnboarded = false;

export function signIn(email, password) {
  return withFallback(
    () =>
      request("/auth/login", {
        method: "POST",
        body: { email, password },
      }),
    () => {
      const normalized = email.trim().toLowerCase();
      const user = FALLBACK_USERS.find(
        (candidate) =>
          candidate.email === normalized && candidate.password === password,
      );
      if (!user) {
        throw new ApiError(401, "Invalid credentials");
      }
      return {
        token: `demo-${user.profileId}`,
        role: user.role,
        profileId: user.profileId,
        displayName: user.displayName,
        initials: user.initials,
        subtitle: user.subtitle,
        onboarded: user.role !== "STUDENT" || offlineOnboarded,
      };
    },
  );
}

export function signUp({ name, email, password, role }) {
  return withFallback(
    () =>
      request("/auth/signup", {
        method: "POST",
        body: { name, email, password, role },
      }),
    () => {
      // Offline: mint a session over the fixture profile, same as the server.
      // Nobody picks a role at sign-up, so offline everyone is a student.
      const offlineRole = role ?? "STUDENT";
      const profileId = offlineRole === "ADVISOR" ? "bill-hudlow" : "morgan-thibodaux";
      const parts = name.trim().split(/\s+/).filter(Boolean);
      const initials = (
        (parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")
      ).toUpperCase();
      return {
        token: `demo-${profileId}`,
        role: offlineRole,
        profileId,
        displayName: name.trim(),
        initials,
        subtitle: offlineRole === "ADVISOR" ? "Freeman · Consultant" : "Finance + CS · Junior",
        onboarded: offlineRole === "ADVISOR",
      };
    },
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

export function resetDemo() {
  offlineOnboarded = false;
  return withFallback(
    () => request("/auth/reset", { method: "POST" }),
    () => null,
  );
}
