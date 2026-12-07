/**
 * The two accounts the e2e specs sign in as. They exist only inside an e2e run:
 * accounts-ready.mjs signs them up through the API, against the fake Supabase and
 * the in-memory database, so nothing here is seeded by the backend or shipped.
 *
 * The advisor needs an email on the backend's advisor list (the reserved
 * advisor_emails rows), because nobody chooses to be an advisor at sign-up.
 */
export const E2E_STUDENT = {
  name: "E2E Student",
  email: "e2e.student@example.test",
  password: "e2e-student-password",
  role: "STUDENT",
};

export const E2E_ADVISOR = {
  name: "E2E Advisor",
  email: "bill.hudlow@tulane.edu",
  password: "e2e-advisor-password",
  role: "ADVISOR",
};
