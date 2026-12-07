import { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

/* A student's goal, the role and the company they are aiming for, kept on
   this phone under their profile. The API has no place for it yet (the
   website shows the target role as locked), so it does not follow them to
   another device. Until they choose, `fallback` stands in. */
const key = (profileId) => `streetcar.goal.${profileId}`;

/** [goal, setGoal] for `profileId`: goal is { role, company }. */
export function useGoal(profileId, fallback) {
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    let alive = true;
    SecureStore.getItemAsync(key(profileId))
      .then((raw) => alive && raw && setSaved(JSON.parse(raw)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [profileId]);

  const goal = { role: saved?.role ?? fallback.role, company: saved?.company ?? fallback.company };
  const setGoal = (change) => {
    const next = { ...goal, ...change };
    setSaved(next);
    SecureStore.setItemAsync(key(profileId), JSON.stringify(next)).catch(() => {});
  };
  return [goal, setGoal];
}
