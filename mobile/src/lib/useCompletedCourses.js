import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api";
import { refreshSchedule } from "./useSchedule";

/* The courses a student confirmed from their degree audit, as GET /me/completed-courses
   returns them. One list per profile, shared in memory, so the Schedule tab and the
   Courses tab (both stay mounted) agree the moment a save lands. The server keeps the
   list; this only keeps the last copy of it.
   status is "loading" until the first answer, then "ready", or "error" when it could not
   be fetched (the list is then empty, and a later save replaces it). */

/* per profile: {courses, status}, and who to tell when it changes */
const stores = new Map();
const listeners = new Set();
const pending = new Set();

const LOADING = { courses: [], status: "loading" };

function put(profileId, next) {
  stores.set(profileId, next);
  listeners.forEach((fn) => fn());
}

async function load(profileId) {
  if (pending.has(profileId)) return;
  pending.add(profileId);
  try {
    put(profileId, { courses: await api.completedCourses(), status: "ready" });
  } catch {
    // Tags and the past courses list simply stay empty; the Schedule tab offers the import again.
    put(profileId, { courses: [], status: "error" });
  } finally {
    pending.delete(profileId);
  }
}

/** Replaces the saved list through the API and tells every user of the hook. Throws the API's error. */
export async function saveCompletedCourses(profileId, courses) {
  const saved = await api.saveCompletedCourses(courses);
  put(profileId, { courses: saved, status: "ready" });
  refreshSchedule(profileId);
  return saved;
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** {courses, status, codes, save} for `profileId`. codes is the Set of course codes the student has
 *  completed (or transferred in), for tagging the catalogue. */
export function useCompletedCourses(profileId) {
  const state = useSyncExternalStore(subscribe, () => stores.get(profileId) ?? LOADING);

  useEffect(() => {
    if (!stores.has(profileId)) load(profileId);
  }, [profileId]);

  const codes = new Set(state.courses.filter((c) => c.status !== "IN_PROGRESS").map((c) => c.code));
  return { courses: state.courses, status: state.status, codes, save: (list) => saveCompletedCourses(profileId, list) };
}

/** Tests only: forget what was read, so each test starts from the server. */
export function forgetCompletedCourses() {
  stores.clear();
  pending.clear();
  listeners.forEach((fn) => fn());
}
