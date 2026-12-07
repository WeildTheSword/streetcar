import { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

/* The courses and sections a student has hearted onto their schedule, kept on
   this phone under their profile as a JSON array of entries
   {code, title, credits, instructor, meeting, section, crn}. An entry is keyed
   by its crn when it has one (a section), else by its course code. Anything
   else in the stored array (an older list of bare codes) is dropped. The API has no
   endpoint for it, so it stays on this phone and does not follow them to
   another device.
   The portal and the schedule tab both stay mounted, so every user of the
   hook shares one list per profile: a heart on one shows on the other. */
const key = (profileId) => `streetcar.schedule.${profileId}`;

/** What an entry is saved under: its crn when it has one, else its course code. */
export const entryKey = (entry) => (entry.crn != null && entry.crn !== "" ? String(entry.crn) : entry.code);

const isEntry = (e) => e !== null && typeof e === "object" && typeof e.code === "string";

/* per profile: the entries, once read, and who to tell when they change */
const lists = new Map();
const listeners = new Map();

const tell = (profileId) => listeners.get(profileId)?.forEach((fn) => fn(lists.get(profileId)));

/** [entries, toggle, isSaved] for `profileId`: entries is the saved list; toggle(entry) adds or
 *  removes it by its key; isSaved(codeOrCrn) says whether that key is on the list. */
export function useSchedule(profileId) {
  const [entries, setEntries] = useState(() => lists.get(profileId) ?? []);

  useEffect(() => {
    let alive = true;
    const mine = listeners.get(profileId) ?? new Set();
    listeners.set(profileId, mine);
    const hear = (next) => alive && setEntries(next);
    mine.add(hear);
    /* already read (the other tab got there first): useState started from it */
    if (!lists.has(profileId))
      SecureStore.getItemAsync(key(profileId))
        .then((raw) => {
          const list = raw ? JSON.parse(raw) : null;
          if (!lists.has(profileId)) lists.set(profileId, Array.isArray(list) ? list.filter(isEntry) : []);
          tell(profileId);
        })
        .catch(() => {});
    return () => {
      alive = false;
      mine.delete(hear);
    };
  }, [profileId]);

  const toggle = (entry) => {
    const now = lists.get(profileId) ?? entries;
    const k = entryKey(entry);
    const next = now.some((e) => entryKey(e) === k) ? now.filter((e) => entryKey(e) !== k) : [...now, entry];
    lists.set(profileId, next);
    tell(profileId);
    SecureStore.setItemAsync(key(profileId), JSON.stringify(next)).catch(() => {});
  };
  const isSaved = (codeOrCrn) => entries.some((e) => entryKey(e) === String(codeOrCrn));
  return [entries, toggle, isSaved];
}

/** Tests only: forget what was read, so each test starts from the store. */
export function forgetSchedules() {
  lists.clear();
}
