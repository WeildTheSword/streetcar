import { useCallback, useEffect, useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";
import { ApiError, api } from "./api";
import { SAVE_ERROR } from "./useSchedule";

/* A student's goal, the role and the company they are aiming for, kept in the
   database through the API (GET and PUT /me/goal), so it follows them to another
   device. It is also their onboarding career goal: onboarding sets the role.
   Until they choose, `fallback` stands in. A change shows at once and is
   undone, with `error` set, if the server does not take it.

   Before the API held it, the goal lived on this phone in SecureStore. The first
   time it loads with none on the server, a stored one is uploaded and deleted. */
const key = (profileId) => `streetcar.goal.${profileId}`;

const EMPTY = Object.freeze({ saved: null, loaded: false, error: null });

/* per profile: what the hook shows (replaced, never edited), who to tell, whether a read is
   under way, and how many changes are still on their way to the server */
const states = new Map();
const listeners = new Map();
const reading = new Set();
const pending = new Map();
/* per profile, how many hearts or changes have been made: a read that began before one is out of date */
const changes = new Map();
/* bumped by forgetGoals, so work still in flight from before it cannot write into what follows */
let epoch = 0;

const read = (profileId) => states.get(profileId) ?? EMPTY;

function write(profileId, patch) {
  states.set(profileId, { ...read(profileId), ...patch });
  listeners.get(profileId)?.forEach((fn) => fn());
}

/* onboarding sets the role alone (SCRUM-173), so the company can be null: the fallback's stands in for it */
const fromServer = (g) => (g && g.targetRole ? { role: g.targetRole, company: g.targetCompany || null } : null);

/** Sends the goal an older version kept on this phone, then deletes it. It stays if the server could
 *  not be reached; one the server refuses outright is dropped. */
async function migrate(profileId, era) {
  const raw = await SecureStore.getItemAsync(key(profileId)).catch(() => null);
  if (!raw || era !== epoch) return;
  let kept = null;
  try {
    kept = JSON.parse(raw);
  } catch {
    /* unreadable: nothing to send */
  }
  if (kept && typeof kept.role === "string" && typeof kept.company === "string" && kept.role && kept.company) {
    try {
      const saved = fromServer(await api.saveGoal({ targetRole: kept.role, targetCompany: kept.company }));
      if (era !== epoch) return;
      if (saved && !read(profileId).saved) write(profileId, { saved });
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 400)) return;
    }
  }
  if (era === epoch) await SecureStore.deleteItemAsync(key(profileId)).catch(() => {});
}

/** Reads the goal from the API once per profile, unless a change is still on its way (it would be overwritten). */
async function load(profileId) {
  if (!profileId || read(profileId).loaded || reading.has(profileId)) return;
  const era = epoch;
  const seen = changes.get(profileId) ?? 0;
  let stale = false;
  reading.add(profileId);
  try {
    const saved = fromServer(await api.goal());
    stale = (changes.get(profileId) ?? 0) !== seen;
    if (era !== epoch || stale || pending.get(profileId)) return;
    write(profileId, { saved, loaded: true });
    if (!saved) await migrate(profileId, era);
    else await SecureStore.deleteItemAsync(key(profileId)).catch(() => {});
  } catch {
    /* offline: the fallback stands, and the next screen to mount tries again */
  } finally {
    if (era === epoch) reading.delete(profileId);
    /* a change landed while it was being read: read again once they have all been sent */
    if (era === epoch && stale && !pending.get(profileId)) load(profileId);
  }
}

/** [goal, setGoal, error] for `profileId`: goal is { role, company }; setGoal({ role }) or
 *  setGoal({ company }) changes one of them; error is a message once a change could not be saved. */
export function useGoal(profileId, fallback) {
  const subscribe = useCallback(
    (onChange) => {
      const mine = listeners.get(profileId) ?? new Set();
      listeners.set(profileId, mine);
      mine.add(onChange);
      return () => mine.delete(onChange);
    },
    [profileId],
  );
  const { saved, error } = useSyncExternalStore(subscribe, () => read(profileId));

  useEffect(() => {
    load(profileId);
  }, [profileId]);

  const goal = { role: saved?.role ?? fallback.role, company: saved?.company ?? fallback.company };
  const setGoal = (change) => {
    const before = read(profileId).saved;
    const next = { ...goal, ...change };
    write(profileId, { saved: next, error: null });
    pending.set(profileId, (pending.get(profileId) ?? 0) + 1);
    changes.set(profileId, (changes.get(profileId) ?? 0) + 1);
    const era = epoch;
    api
      .saveGoal({ targetRole: next.role, targetCompany: next.company })
      .catch(() => era === epoch && write(profileId, { saved: before, error: SAVE_ERROR }))
      .finally(() => {
        if (era !== epoch) return;
        pending.set(profileId, pending.get(profileId) - 1);
        if (!pending.get(profileId)) load(profileId);
      });
  };
  return [goal, setGoal, error];
}

/** Reads the goal again for `profileId`, after something other than this hook changed it on the
 *  server: saving the onboarding answers sets the goal's role. A read already under way is
 *  treated as out of date and made again. */
export function refreshGoal(profileId) {
  if (!profileId) return;
  changes.set(profileId, (changes.get(profileId) ?? 0) + 1);
  write(profileId, { loaded: false });
  load(profileId);
}

/** Tests only: forget what was read, so each test starts from the store. */
export function forgetGoals() {
  epoch += 1;
  states.clear();
  reading.clear();
  pending.clear();
  changes.clear();
}
