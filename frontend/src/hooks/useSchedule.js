import { useCallback, useEffect, useRef, useState } from "react";
import { addToSchedule, fetchSchedule, removeFromSchedule } from "@/services/studentService";

/** What the page says when a heart could not be saved, in the phone's words. */
export const SAVE_ERROR = "Could not save that. Check your connection and try again.";

/** What a failed save says: the server's own words for a 400 that has some (a full schedule), else the connection message. */
const saveMessage = (failure) => (failure?.status === 400 && failure.message ? failure.message : SAVE_ERROR);

/** What an entry is saved under: its crn when it has one, else its course code (as the phone keys it). */
export const entryKey = (entry) => (entry.crn != null && entry.crn !== "" ? String(entry.crn) : entry.code);

const isEntry = (entry) => entry !== null && typeof entry === "object" && typeof entry.code === "string";

/** The entry as the API takes it: only its own fields, with null for what it lacks. */
const upload = (entry) => ({
  code: entry.code,
  title: entry.title,
  credits: entry.credits ?? null,
  instructor: entry.instructor ?? null,
  meeting: entry.meeting ?? null,
  section: entry.section ?? null,
  crn: entry.crn ?? null,
  rating: entry.rating ?? null,
});

/**
 * The student's hearted schedule from GET /me/schedule, the list the phone's
 * Courses, portal and Schedule tabs share. A heart shows at once, is sent with
 * POST or DELETE /me/schedule, and is undone with `error` set if the server
 * does not take it. `loadError` is set when the list could not be read, and
 * `reload` reads it again.
 */
export function useSchedule() {
  const [entries, setEntries] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [error, setError] = useState(null);
  const current = useRef([]);
  const pending = useRef(0);
  const changes = useRef(0);
  const alive = useRef(true);

  const apply = useCallback((next) => {
    current.current = next;
    setEntries(next);
  }, []);

  // A heart made while the list was being read is newer than what came back, so that answer is dropped.
  const read = useCallback(() => {
    const seen = changes.current;
    return Promise.resolve()
      .then(() => fetchSchedule())
      .then(
        (list) => {
          if (!alive.current || changes.current !== seen || pending.current > 0) return;
          apply(Array.isArray(list) ? list.filter(isEntry) : []);
          setLoaded(true);
          setLoadError(null);
        },
        (failure) => {
          if (alive.current) setLoadError(failure.message);
        },
      );
  }, [apply]);

  useEffect(() => {
    alive.current = true;
    read();
    return () => {
      alive.current = false;
    };
  }, [read]);

  const toggle = useCallback(
    (entry) => {
      const key = entryKey(entry);
      const before = current.current;
      const at = before.findIndex((e) => entryKey(e) === key);
      const adding = at < 0;
      apply(adding ? [...before, entry] : before.filter((e) => entryKey(e) !== key));
      setError(null);
      pending.current += 1;
      changes.current += 1;

      Promise.resolve()
        .then(() => (adding ? addToSchedule(upload(entry)) : removeFromSchedule(key)))
        .catch((failure) => {
          if (!alive.current) return;
          const now = current.current;
          const undone = adding
            ? now.filter((e) => entryKey(e) !== key)
            : now.some((e) => entryKey(e) === key)
              ? now
              : [...now.slice(0, at), entry, ...now.slice(at)];
          apply(undone);
          setError(saveMessage(failure));
        })
        .finally(() => {
          pending.current -= 1;
        });
    },
    [apply],
  );

  /** Swaps one entry for another in place (the section a student picked): the new one is saved first, then the old one removed. */
  const replace = useCallback(
    (from, to) => {
      const fromKey = entryKey(from);
      const toKey = entryKey(to);
      const before = current.current;
      const at = before.findIndex((e) => entryKey(e) === fromKey);
      if (at < 0 || before.some((e) => entryKey(e) === toKey)) return;
      apply(before.map((e, i) => (i === at ? to : e)));
      setError(null);
      pending.current += 1;
      changes.current += 1;

      Promise.resolve()
        .then(() => addToSchedule(upload(to)))
        .then(() =>
          Promise.resolve()
            .then(() => removeFromSchedule(fromKey))
            .catch((failure) => {
              Promise.resolve()
                .then(() => removeFromSchedule(toKey))
                .catch(() => {});
              throw failure;
            }),
        )
        .catch((failure) => {
          if (!alive.current) return;
          apply(current.current.map((e) => (entryKey(e) === toKey ? from : e)));
          setError(saveMessage(failure));
        })
        .finally(() => {
          pending.current -= 1;
        });
    },
    [apply],
  );

  const isSaved = (codeOrCrn) => entries.some((e) => entryKey(e) === String(codeOrCrn));

  return { entries, loaded, loadError, reload: read, toggle, replace, isSaved, error };
}
