import { E2E_ADVISOR, E2E_STUDENT } from "./accounts.mjs";

/**
 * Creates the e2e accounts and waits until they can sign in. The backend seeds no
 * account the specs could use, so each run signs its own up through the API (the
 * fake Supabase and the in-memory database both start empty), and a second run
 * against a server that is still up simply finds them taken.
 */
const API = "http://127.0.0.1:8080";
const GIVE_UP_AFTER_MS = 60_000;

async function post(path, body) {
  return fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export default async function accountsReady() {
  const deadline = Date.now() + GIVE_UP_AFTER_MS;
  for (const account of [E2E_STUDENT, E2E_ADVISOR]) {
    const signUp = await post("/auth/signup", account);
    // 409: an earlier run already made it, on a server that was left running.
    if (signUp.status !== 200 && signUp.status !== 409) {
      throw new Error(`${account.role} e2e account could not sign up: the API answered ${signUp.status}.`);
    }
    let status;
    do {
      status = (await post("/auth/login", { email: account.email, password: account.password })).status;
      if (status === 200) break;
      await new Promise((resolve) => setTimeout(resolve, 500));
    } while (Date.now() < deadline);
    if (status !== 200) throw new Error(`${account.role} e2e account could not sign in: the API answered ${status}.`);
  }
}
