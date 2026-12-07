import { leaveGoogleMarker } from "@/auth/googleMarker";
import { googleSignInEnabled } from "@/auth/googleSignIn";

const FALLBACK = "Apple sign-in is not available right now.";

/** Apple's mark, the shape Apple asks its sign-in buttons to carry. */
function AppleMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-[18px] fill-current">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

/**
 * Starts an Apple sign-in through Supabase, as GoogleSignInButton starts a
 * Google one (SCRUM-170): the browser goes to Supabase's authorize address
 * with provider=apple, and Apple sends it back to /auth/callback, which takes
 * it only with the marker left here. Before leaving it asks Supabase whether
 * Apple is switched on: when Supabase answers with an error instead of
 * sending the browser on to Apple, its message goes to `onError` and the
 * browser stays. Renders nothing when VITE_SUPABASE_URL is not set.
 */
export function AppleSignInButton({ disabled = false, onError }) {
  if (!googleSignInEnabled()) return null;
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  async function leaveForApple() {
    const redirectTo = encodeURIComponent(`${window.location.origin}/auth/callback`);
    const url = `${supabaseUrl}/auth/v1/authorize?provider=apple&redirect_to=${redirectTo}`;
    onError?.(null);
    try {
      const answer = await fetch(url, { redirect: "manual" });
      /* a provider that is on sends the browser on (an opaque redirect here) */
      if (answer.type !== "opaqueredirect" && !answer.ok && answer.status !== 0) {
        const body = await answer.json().catch(() => ({}));
        onError?.(body.msg ?? body.error_description ?? body.message ?? FALLBACK);
        return;
      }
    } catch {
      /* Supabase could not be asked from here: go anyway, and let it answer there */
    }
    leaveGoogleMarker();
    window.location.assign(url);
  }

  return (
    <button
      type="button"
      onClick={leaveForApple}
      disabled={disabled}
      className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border-[1.2px] border-[#e2e1dc] bg-surface text-[15.5px] font-semibold text-ink transition-colors outline-none hover:bg-sidebar-bg focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-60"
    >
      <AppleMark />
      Continue with Apple
    </button>
  );
}
