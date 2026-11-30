/**
 * The session's role, as GET /auth/me named it (or, offline, the fixture).
 * This only decides what the UI shows; the backend enforces every rule.
 */
export function sessionRole(session) {
  return session?.role ?? null;
}
