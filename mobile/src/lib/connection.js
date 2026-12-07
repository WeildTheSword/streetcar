// What the app knows about its connection to the API, as a tiny store read
// through useSyncExternalStore. After frontend/src/services/connectionStatus.js.
//
// api.js does not report its requests here, so the app asks for itself: a
// probe is a plain GET to a route the backend really has. /courses needs a
// token, so an unsigned probe is answered 401, and any answer at all means
// the server is up. Only a probe that never gets one, or one that runs past
// SLOW_PROBE_MS (Render's free plan waking from sleep), is news.
import { API_URL } from "./api";

/** How long a probe may run before the notice says the server is waking. */
export const SLOW_PROBE_MS = 3000;
/** A probe that has run this long is given up on as unreachable. */
export const PROBE_TIMEOUT_MS = 75_000;
/** The first probe, and the gap between the rest. */
export const FIRST_PROBE_MS = 8000;
export const PROBE_EVERY_MS = 30_000;

const INITIAL = { live: true, waking: false };
let status = INITIAL;
const listeners = new Set();

function update(changes) {
  const next = { ...status, ...changes };
  if (next.live === status.live && next.waking === status.waking) return;
  status = next;
  listeners.forEach((listener) => listener());
}

/** The current status: the same object until something changes. */
export function getConnectionStatus() {
  return status;
}

/** Calls `listener` on every change; returns the function that stops it. */
export function subscribeConnectionStatus(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Puts the store back to its start. For tests. */
export function resetConnectionStatus() {
  status = INITIAL;
  listeners.forEach((listener) => listener());
}

/** Asks the server once whether it is there, and records the answer. */
export async function probeConnection() {
  if (!API_URL) return;
  const controller = new AbortController();
  const slow = setTimeout(() => update({ waking: true }), SLOW_PROBE_MS);
  const giveUp = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    await fetch(`${API_URL}/courses`, { signal: controller.signal });
    update({ live: true, waking: false });
  } catch {
    update({ live: false, waking: false });
  } finally {
    clearTimeout(slow);
    clearTimeout(giveUp);
  }
}
