/**
 * Waits until the demo accounts can sign in. The API answers requests a moment
 * before it has seeded its accounts and given them Supabase users, so the first
 * spec could otherwise sign in too early and be refused.
 */
const API = "http://127.0.0.1:8080";
const ACCOUNTS = ["morgan@tulane.edu", "bill.hudlow@tulane.edu"];
const GIVE_UP_AFTER_MS = 60_000;

export default async function accountsReady() {
  const deadline = Date.now() + GIVE_UP_AFTER_MS;
  for (const email of ACCOUNTS) {
    let status;
    do {
      const response = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "streetcar" }),
      });
      status = response.status;
      if (status === 200) break;
      await new Promise((resolve) => setTimeout(resolve, 500));
    } while (Date.now() < deadline);
    if (status !== 200) throw new Error(`${email} could not sign in: the API answered ${status}.`);
  }
}
