import { useCallback, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

/* Whether Dawn's tour (SCRUM-162) is due for an account, kept in the keychain
   per account: "due" once a new account has made its character, "seen" once
   the tour has been finished or skipped. Nothing stored means neither, which
   is where every account made before the tour starts, so it never springs on
   someone who signed up before it existed. Account's "Show the tour again"
   sets it back to due. */

const PREFIX = "streetcar.dawn.";
const DUE = "due";
const SEEN = "seen";

/* every key written this run, so tests can put them all back */
const written = new Set();
/* every mounted guide, told when a value changes so it reads it again */
const listeners = new Set();
const announce = () => listeners.forEach((fn) => fn());

/** The `sub` of a Supabase token: the account's own id. Null for anything else. */
function subject(token) {
  try {
    const part = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const sub = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "="))).sub;
    return typeof sub === "string" && sub ? sub : null;
  } catch {
    return null;
  }
}

/** The keychain key for one account's tour. The session names a fixture
 *  profile shared by many accounts, so the token's id is used where there is
 *  one, otherwise the role and name. Keychain keys allow only these characters. */
export function tourKey(session) {
  if (!session) return null;
  const who = subject(session.token) ?? `${session.role}-${session.displayName ?? session.profileId ?? ""}`;
  return `${PREFIX}${who}`.replace(/[^A-Za-z0-9._-]/g, "_");
}

async function write(session, value) {
  const key = tourKey(session);
  if (!key) return;
  written.add(key);
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    /* a keychain that will not write only means the tour may show again */
  }
  announce();
}

/** A new account has made its character: the tour is due once they reach their side. */
export const markTourDue = (session) => write(session, DUE);

/** Account's "Show the tour again". */
export const showTourAgain = (session) => write(session, DUE);

/** The tour has been finished or skipped. */
export const markTourSeen = (session) => write(session, SEEN);

/** Whether the tour should show now for `session`, and `finish` to put it away
 *  for good. It waits for the character and, for a student, the onboarding. */
export function useGuide(session) {
  const key = tourKey(session);
  const [stored, setStored] = useState({ key: null, value: null });

  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    const read = () =>
      SecureStore.getItemAsync(key)
        .then((value) => alive && setStored({ key, value }))
        .catch(() => {});
    read();
    listeners.add(read);
    return () => {
      alive = false;
      listeners.delete(read);
    };
  }, [key]);

  const ready =
    !!session && session.hasCharacter !== false && (session.role !== "STUDENT" || session.onboarded !== false);
  const due = ready && stored.key === key && stored.value === DUE;
  const finish = useCallback(() => markTourSeen(session), [session]);
  return { due, finish };
}

/** Tests only: forget every tour written, so each test starts with none due. */
export async function forgetTours() {
  await Promise.all([...written].map((key) => SecureStore.deleteItemAsync(key)));
  written.clear();
}
