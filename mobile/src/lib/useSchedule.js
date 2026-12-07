import { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

/* The courses a student has hearted onto their schedule, kept on this phone
   under their profile as a JSON array of course codes. The API has no
   endpoint for it, so it stays on this phone and does not follow them to
   another device.
   The portal and the schedule tab both stay mounted, so every user of the
   hook shares one list per profile: a heart on one shows on the other. */
const key = (profileId) => `streetcar.schedule.${profileId}`;

/* per profile: the codes, once read, and who to tell when they change */
const lists = new Map();
const listeners = new Map();

const tell = (profileId) => listeners.get(profileId)?.forEach((fn) => fn(lists.get(profileId)));

/** [codes, toggle] for `profileId`: codes is an array of course codes; toggle(code) adds or removes one. */
export function useSchedule(profileId) {
  const [codes, setCodes] = useState(() => lists.get(profileId) ?? []);

  useEffect(() => {
    let alive = true;
    const mine = listeners.get(profileId) ?? new Set();
    listeners.set(profileId, mine);
    const hear = (next) => alive && setCodes(next);
    mine.add(hear);
    /* already read (the other tab got there first): useState started from it */
    if (!lists.has(profileId))
      SecureStore.getItemAsync(key(profileId))
        .then((raw) => {
          const list = raw ? JSON.parse(raw) : null;
          if (!lists.has(profileId)) lists.set(profileId, Array.isArray(list) ? list : []);
          tell(profileId);
        })
        .catch(() => {});
    return () => {
      alive = false;
      mine.delete(hear);
    };
  }, [profileId]);

  const toggle = (code) => {
    const now = lists.get(profileId) ?? codes;
    const next = now.includes(code) ? now.filter((c) => c !== code) : [...now, code];
    lists.set(profileId, next);
    tell(profileId);
    SecureStore.setItemAsync(key(profileId), JSON.stringify(next)).catch(() => {});
  };
  return [codes, toggle];
}

/** Tests only: forget what was read, so each test starts from the store. */
export function forgetSchedules() {
  lists.clear();
}
