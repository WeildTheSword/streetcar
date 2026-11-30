// What the UI should know about the backend connection, as a tiny store that
// React reads through useSyncExternalStore.
//
// `live` is false while api.js is serving the fixtures in data/fallback.js.
// `waking` is true while any request has been in flight longer than
// SLOW_REQUEST_MS, which on Render's free tier usually means the server is
// starting up from sleep.

/** How long a request may run before the UI says the server is waking up. */
export const SLOW_REQUEST_MS = 3000;

const INITIAL = { live: true, waking: false };

let status = INITIAL;
let slowRequests = 0;
const listeners = new Set();

function update(changes) {
  const next = { ...status, ...changes };
  if (next.live === status.live && next.waking === status.waking) return;
  status = next;
  listeners.forEach((listener) => listener());
}

/** The current status. The same object is returned until something changes. */
export function getConnectionStatus() {
  return status;
}

/** Calls `listener` on every change. Returns a function that unsubscribes it. */
export function subscribeConnectionStatus(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Records whether the last data came from the API (true) or the fixtures (false). */
export function setLive(live) {
  update({ live });
}

/**
 * Starts timing one request. Call the returned function when it settles; if
 * it ran past SLOW_REQUEST_MS, `waking` stays true until every slow request
 * has finished.
 */
export function startRequest() {
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    slowRequests += 1;
    update({ waking: true });
  }, SLOW_REQUEST_MS);

  return () => {
    clearTimeout(timer);
    if (!slow) return;
    slowRequests -= 1;
    if (slowRequests === 0) update({ waking: false });
  };
}

/** Puts the store back to its starting state. For tests. */
export function resetConnectionStatus() {
  slowRequests = 0;
  status = INITIAL;
  listeners.forEach((listener) => listener());
}
