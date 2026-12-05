// Proof that a Google sign-in was started from this tab's own button. Without
// it, a crafted link to the callback could sign someone into another person's
// account, so AuthCallbackPage takes nothing from the URL unless it was left.
const MARKER_KEY = "streetcar.google-sign-in";

/** Leaves the marker, just before the browser goes to Google. */
export function leaveGoogleMarker() {
  try {
    sessionStorage.setItem(MARKER_KEY, "started");
  } catch {
    // With storage blocked the callback finds no marker and refuses.
  }
}

/** Uses the marker up. True only if one had been left. */
export function takeGoogleMarker() {
  try {
    const left = sessionStorage.getItem(MARKER_KEY) !== null;
    sessionStorage.removeItem(MARKER_KEY);
    return left;
  } catch {
    return false;
  }
}
