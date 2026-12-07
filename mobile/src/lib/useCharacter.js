import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api } from "./api";
import { useSession } from "./session";

/* The signed-in person's character (SCRUM-150): one of the street crowd's
   people with a colour for their skin and their clothes, kept in the database
   through the API (GET and PUT /me/character). Read once per session and
   shared by every screen that shows it; null until loaded, and null for
   someone who has not made one yet. Saving waits for the server, and on
   success marks the session as having a character, which lets them past the
   character screen. */

export const CHARACTER_SAVE_ERROR = "Your character could not be saved. Please try again.";

const EMPTY = Object.freeze({ saved: null, loaded: false, error: null });

/* per session token: what the hook shows (replaced, never edited), who to tell, and whether a read is under way */
const states = new Map();
const listeners = new Map();
const reading = new Set();
/* bumped by forgetCharacters, so work still in flight from before it cannot write into what follows */
let epoch = 0;

const read = (key) => states.get(key) ?? EMPTY;

function write(key, patch) {
  states.set(key, { ...read(key), ...patch });
  listeners.get(key)?.forEach((fn) => fn());
}

const fromServer = (c) =>
  c && typeof c.peepId === "number" ? { peepId: c.peepId, skin: c.skin ?? null, clothes: c.clothes ?? null } : null;

/** Reads the character from the API once per session. */
async function load(key) {
  if (read(key).loaded || reading.has(key)) return;
  const era = epoch;
  reading.add(key);
  try {
    const saved = fromServer(await api.character());
    if (era === epoch && !read(key).loaded) write(key, { saved, loaded: true });
  } catch {
    /* offline: nothing is shown for now, and the next screen to mount tries again */
  } finally {
    if (era === epoch) reading.delete(key);
  }
}

/** [character, save, error, loaded]: character is { peepId, skin, clothes } or null; save(character)
 *  sends it and resolves true once the server has it, or false with error set. */
export function useCharacter() {
  const { session, updateSession } = useSession();
  const key = session?.token ?? null;
  const subscribe = useCallback(
    (onChange) => {
      const mine = listeners.get(key) ?? new Set();
      listeners.set(key, mine);
      mine.add(onChange);
      return () => mine.delete(onChange);
    },
    [key],
  );
  const { saved, loaded, error } = useSyncExternalStore(subscribe, () => read(key));

  useEffect(() => {
    if (key) load(key);
  }, [key]);

  const save = async (character) => {
    if (!key) return false;
    const era = epoch;
    const body = {
      peepId: character.peepId,
      skin: character.skin ? character.skin.toLowerCase() : null,
      clothes: character.clothes ? character.clothes.toLowerCase() : null,
    };
    write(key, { error: null });
    try {
      const answer = fromServer(await api.saveCharacter(body)) ?? body;
      if (era !== epoch) return false;
      write(key, { saved: answer, loaded: true });
      if (session.hasCharacter !== true) await updateSession({ hasCharacter: true });
      return true;
    } catch {
      if (era === epoch) write(key, { error: CHARACTER_SAVE_ERROR });
      return false;
    }
  };
  return [saved, save, error, loaded];
}

/** Tests only: forget what was read, so each test starts from the store. */
export function forgetCharacters() {
  epoch += 1;
  states.clear();
  reading.clear();
}
