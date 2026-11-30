import { leaveGoogleMarker } from "@/auth/googleMarker";
import { Button } from "@/components/ui/button";

/**
 * Starts a Google sign-in through Supabase. It is a real navigation, not a
 * fetch: Google signs the user in on its own page, then sends the browser back
 * to /auth/callback. Renders nothing when VITE_SUPABASE_URL is not set.
 */
export function GoogleSignInButton() {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) return null;

  function leaveForGoogle() {
    const redirectTo = encodeURIComponent(`${window.location.origin}/auth/callback`);
    leaveGoogleMarker();
    window.location.assign(
      `${supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${redirectTo}`,
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={leaveForGoogle}
      className="mt-4 h-10 w-full rounded-lg border-hairline-strong bg-white text-[13.5px] font-medium text-ink hover:bg-sidebar-bg"
    >
      Continue with Google
    </Button>
  );
}
