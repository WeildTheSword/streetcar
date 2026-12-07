import { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

/* The courses a student has hearted onto their schedule, kept on this phone
   under their profile as a JSON array of course codes. The API has no
   endpoint for it, so it stays on this phone and does not follow them to
   another device. */
const key = (profileId) => `streetcar.schedule.${profileId}`;

/** [codes, toggle] for `profileId`: codes is an array of course codes; toggle(code) adds or removes one. */
export function useSchedule(profileId) {
  const [codes, setCodes] = useState([]);

  useEffect(() => {
    let alive = true;
    SecureStore.getItemAsync(key(profileId))
      .then((raw) => {
        const list = raw ? JSON.parse(raw) : null;
        if (alive && Array.isArray(list)) setCodes(list);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [profileId]);

  const toggle = (code) => {
    const next = codes.includes(code) ? codes.filter((c) => c !== code) : [...codes, code];
    setCodes(next);
    SecureStore.setItemAsync(key(profileId), JSON.stringify(next)).catch(() => {});
  };
  return [codes, toggle];
}
