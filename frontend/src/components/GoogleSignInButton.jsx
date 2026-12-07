import { leaveGoogleMarker } from "@/auth/googleMarker";
import { googleSignInEnabled } from "@/auth/googleSignIn";
import googleG from "@/assets/entry/google-g.png";

/**
 * Starts a Google sign-in through Supabase. It is a real navigation, not a
 * fetch: Google signs the user in on its own page, then sends the browser back
 * to /auth/callback. Renders nothing when VITE_SUPABASE_URL is not set.
 * Dressed like the phone's: white, outlined, Google's own G beside the words.
 */
export function GoogleSignInButton({ disabled = false }) {
  if (!googleSignInEnabled()) return null;
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  function leaveForGoogle() {
    const redirectTo = encodeURIComponent(`${window.location.origin}/auth/callback`);
    leaveGoogleMarker();
    window.location.assign(
      `${supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${redirectTo}`,
    );
  }

  return (
    <button
      type="button"
      onClick={leaveForGoogle}
      disabled={disabled}
      className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border-[1.2px] border-[#e2e1dc] bg-surface text-[15.5px] font-semibold text-ink transition-colors outline-none hover:bg-sidebar-bg focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-60"
    >
      <img src={googleG} alt="" className="size-[18px]" />
      Continue with Google
    </button>
  );
}
