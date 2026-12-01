/** The sign-in itself went through, but GET /auth/me would not say who it was for. */
export class SessionError extends Error {
  constructor(cause) {
    super("We could not load your account. Please sign in again.");
    this.cause = cause;
  }
}
