import { useCallback, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { tourKey } from "./useGuide";

/* The advisor's tip under their header character (A03): "due" once a new
   advisor has saved their first character, "seen" once dismissed. Kept in
   the keychain per account, like Dawn's tour (useGuide), so it shows once.
   Students and alumni never see it. */

const DUE = "due";
const SEEN = "seen";

/* every key written this run, so tests can put them all back */
const written = new Set();
/* every mounted tip, told when a value changes so it reads it again */
const listeners = new Set();
const announce = () => listeners.forEach((fn) => fn());

/** The keychain key for one account's tip: the tour's key under its own prefix. */
function tipKey(session) {
  const key = tourKey(session);
  return key ? key.replace("streetcar.dawn.", "streetcar.charactertip.") : null;
}

async function write(session, value) {
  const key = tipKey(session);
  if (!key) return;
  written.add(key);
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    /* a keychain that will not write only means the tip may show again, or not at all */
  }
  announce();
}

/** A new advisor has saved their first character: the tip shows when they land on Today. */
export const markCharacterTipDue = (session) => write(session, DUE);

/** Whether the tip shows now for `session` (an ADVISOR only), and `dismiss` to put it away for good. */
export function useCharacterTip(session) {
  const key = session?.role === "ADVISOR" ? tipKey(session) : null;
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

  const due = !!key && stored.key === key && stored.value === DUE;
  const dismiss = useCallback(() => {
    if (due) write(session, SEEN);
  }, [due, session]);
  return { due, dismiss };
}

/** Tests only: forget every tip written, so each test starts with none due. */
export async function forgetCharacterTips() {
  await Promise.all([...written].map((key) => SecureStore.deleteItemAsync(key)));
  written.clear();
}
