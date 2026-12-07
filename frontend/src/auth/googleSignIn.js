/** True when the app knows where Supabase is, so "Continue with Google" can be offered. */
export function googleSignInEnabled() {
  return Boolean(import.meta.env.VITE_SUPABASE_URL);
}
