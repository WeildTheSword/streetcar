import { useCallback, useEffect, useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";
import { ApiError, api } from "./api";

/* The courses and sections a student has hearted onto their schedule, kept in
   the database through the API (GET, POST and DELETE /me/schedule), so they
   follow the student to another device. An entry is
   {code, title, credits, instructor, meeting, section, crn, rating} and is
   keyed by its crn when it has one (a section), else by its course code.

   The portal, the schedule tab and the courses tab all stay mounted, so every
   user of the hook shares one list per profile: a heart on one shows on the
   others. A heart is applied at once and sent in the background; if the server
   refuses or cannot be reached it is undone and `error` says so.

   Before the API held the list, it lived on this phone in SecureStore. The
   first time the list loads, anything still there that the server does not have
   is uploaded and the stored copy is deleted. */
const key = (profileId) => `streetcar.schedule.${profileId}`;

/** What the hook says when a heart could not be saved. */
export const SAVE_ERROR = "Could not save that. Check your connection and try again.";

/** What an entry is saved under: its crn when it has one, else its course code. */
export const entryKey = (entry) => (entry.crn != null && entry.crn !== "" ? String(entry.crn) : entry.code);

const isEntry = (e) => e !== null && typeof e === "object" && typeof e.code === "string";

const MAX_ENTRIES = 60;
const EMPTY = Object.freeze({ entries: [], loaded: false, error: null });

/* per profile: what the hook shows (replaced, never edited, so React sees a change), who to tell,
   whether a read is under way, and how many hearts are still on their way to the server */
const states = new Map();
const listeners = new Map();
const reading = new Set();
const pending = new Map();
/* per profile, how many hearts or changes have been made: a read that began before one is out of date */
const changes = new Map();
/* bumped by forgetSchedules, so work still in flight from before it cannot write into what follows */
let epoch = 0;

const read = (profileId) => states.get(profileId) ?? EMPTY;

function write(profileId, patch) {
  states.set(profileId, { ...read(profileId), ...patch });
  listeners.get(profileId)?.forEach((fn) => fn());
}

/** The entry as the API takes it: only its own fields, and a rating of null when it has none. */
const upload = (e) => ({
  code: e.code,
  title: e.title,
  credits: e.credits ?? null,
  instructor: e.instructor ?? null,
  meeting: e.meeting ?? null,
  section: e.section ?? null,
  crn: e.crn ?? null,
  rating: e.rating ?? null,
});

/** Sends what an older version kept on this phone and the server lacks, then deletes the stored copy.
 *  The copy stays if the server could not be reached, to try again next time; an entry the server
 *  refuses outright (it is not a valid course) is dropped. */
async function migrate(profileId, onServer, era) {
  const raw = await SecureStore.getItemAsync(key(profileId)).catch(() => null);
  if (!raw || era !== epoch) return;
  let kept;
  try {
    kept = JSON.parse(raw);
  } catch {
    kept = [];
  }
  const have = new Set(onServer.map(entryKey));
  const todo = (Array.isArray(kept) ? kept : [])
    .filter(isEntry)
    .filter((e) => !have.has(entryKey(e)))
    .slice(0, Math.max(0, MAX_ENTRIES - onServer.length));
  let complete = true;
  for (const e of todo) {
    try {
      const saved = await api.saveToSchedule(upload(e));
      if (era !== epoch) return;
      const now = read(profileId).entries;
      if (!now.some((x) => entryKey(x) === entryKey(saved))) write(profileId, { entries: [...now, saved] });
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 400)) {
        complete = false;
        break;
      }
    }
  }
  if (complete && era === epoch) await SecureStore.deleteItemAsync(key(profileId)).catch(() => {});
}

/** Reads the list from the API once per profile, unless a heart is still on its way (it would be overwritten). */
async function load(profileId) {
  if (read(profileId).loaded || reading.has(profileId)) return;
  const era = epoch;
  const seen = changes.get(profileId) ?? 0;
  let stale = false;
  reading.add(profileId);
  try {
    const list = await api.schedule();
    stale = (changes.get(profileId) ?? 0) !== seen;
    if (era !== epoch || stale || pending.get(profileId)) return;
    const onServer = Array.isArray(list) ? list.filter(isEntry) : [];
    write(profileId, { entries: onServer, loaded: true });
    await migrate(profileId, onServer, era);
  } catch {
    /* offline: the list stays as it is, and the next screen to mount tries again */
  } finally {
    if (era === epoch) reading.delete(profileId);
    /* a heart landed while it was being read: read again once they have all been sent */
    if (era === epoch && stale && !pending.get(profileId)) load(profileId);
  }
}

/** Applies a heart at once, sends it, and undoes it if the server does not take it. */
function change(profileId, entry) {
  const k = entryKey(entry);
  const { entries } = read(profileId);
  const at = entries.findIndex((e) => entryKey(e) === k);
  const adding = at < 0;
  write(profileId, { entries: adding ? [...entries, entry] : entries.filter((e) => entryKey(e) !== k), error: null });
  pending.set(profileId, (pending.get(profileId) ?? 0) + 1);
  changes.set(profileId, (changes.get(profileId) ?? 0) + 1);
  const era = epoch;

  const send = adding ? api.saveToSchedule(upload(entry)) : api.removeFromSchedule(k);
  send
    .catch(() => {
      if (era !== epoch) return;
      const now = read(profileId).entries;
      const undone = adding
        ? now.filter((e) => entryKey(e) !== k)
        : now.some((e) => entryKey(e) === k)
          ? now
          : [...now.slice(0, at), entry, ...now.slice(at)];
      write(profileId, { entries: undone, error: SAVE_ERROR });
    })
    .finally(() => {
      if (era !== epoch) return;
      pending.set(profileId, pending.get(profileId) - 1);
      if (!pending.get(profileId)) load(profileId);
    });
}

/** Swaps one entry for another in place (the section a student picked): the new one is saved first, then
 *  the old one removed; if either is refused the swap is undone and `error` says so. */
function swap(profileId, from, to) {
  const fromKey = entryKey(from);
  const toKey = entryKey(to);
  const { entries } = read(profileId);
  if (!entries.some((e) => entryKey(e) === fromKey) || entries.some((e) => entryKey(e) === toKey)) return;
  write(profileId, { entries: entries.map((e) => (entryKey(e) === fromKey ? to : e)), error: null });
  pending.set(profileId, (pending.get(profileId) ?? 0) + 1);
  changes.set(profileId, (changes.get(profileId) ?? 0) + 1);
  const era = epoch;

  api
    .saveToSchedule(upload(to))
    .then(() =>
      api.removeFromSchedule(fromKey).catch((failure) => {
        api.removeFromSchedule(toKey).catch(() => {});
        throw failure;
      }),
    )
    .catch(() => {
      if (era !== epoch) return;
      write(profileId, {
        entries: read(profileId).entries.map((e) => (entryKey(e) === toKey ? from : e)),
        error: SAVE_ERROR,
      });
    })
    .finally(() => {
      if (era !== epoch) return;
      pending.set(profileId, pending.get(profileId) - 1);
      if (!pending.get(profileId)) load(profileId);
    });
}

/** Reads the list again from the server, for when something else changed it (the backend puts the
 *  courses a transcript lists as in progress onto the schedule). */
export function refreshSchedule(profileId) {
  const state = read(profileId);
  if (!state.loaded) return;
  states.set(profileId, { ...state, loaded: false });
  load(profileId);
}

/** [entries, toggle, isSaved, error, replace] for `profileId`: entries is the saved list; toggle(entry) adds or
 *  removes it by its key; isSaved(codeOrCrn) says whether that key is on the list; error is a message
 *  once a heart could not be saved, and null again at the next one; replace(from, to) swaps an entry for
 *  another, a course for the section picked. */
export function useSchedule(profileId) {
  const subscribe = useCallback(
    (onChange) => {
      const mine = listeners.get(profileId) ?? new Set();
      listeners.set(profileId, mine);
      mine.add(onChange);
      return () => mine.delete(onChange);
    },
    [profileId],
  );
  const { entries, error } = useSyncExternalStore(subscribe, () => read(profileId));

  useEffect(() => {
    load(profileId);
  }, [profileId]);

  const toggle = (entry) => change(profileId, entry);
  const isSaved = (codeOrCrn) => entries.some((e) => entryKey(e) === String(codeOrCrn));
  const replace = (from, to) => swap(profileId, from, to);
  return [entries, toggle, isSaved, error, replace];
}

/** Tests only: forget what was read, so each test starts from the store. */
export function forgetSchedules() {
  epoch += 1;
  states.clear();
  reading.clear();
  pending.clear();
  changes.clear();
}
