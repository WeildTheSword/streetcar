import { useCallback, useEffect, useRef, useState } from "react";
import { fetchGoal, saveGoal } from "@/services/studentService";
import { SAVE_ERROR } from "@/hooks/useSchedule";

const fromServer = (goal) =>
  goal && goal.targetRole && goal.targetCompany ? { role: goal.targetRole, company: goal.targetCompany } : null;

/**
 * The role and company the student is aiming for, from GET /me/goal, as the
 * phone's portal reads it. Until they choose one, `fallback` ({ role, company })
 * stands in, the same default the phone shows. `setGoal({ role })` or
 * `setGoal({ company })` shows the change at once, saves it with PUT /me/goal,
 * and undoes it with `error` set if the server does not take it.
 */
export function useGoal(fallback) {
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);
  const savedRef = useRef(null);
  const changes = useRef(0);

  const keep = useCallback((next) => {
    savedRef.current = next;
    setSaved(next);
  }, []);

  useEffect(() => {
    let alive = true;
    const seen = changes.current;
    Promise.resolve()
      .then(() => fetchGoal())
      .then(
        (goal) => {
          if (alive && changes.current === seen) keep(fromServer(goal));
        },
        () => {
          // Unreadable: the fallback stands, as on the phone.
        },
      );
    return () => {
      alive = false;
    };
  }, [keep]);

  const goal = { role: saved?.role ?? fallback.role, company: saved?.company ?? fallback.company };

  const setGoal = (change) => {
    const before = savedRef.current;
    const next = { ...goal, ...change };
    keep(next);
    setError(null);
    changes.current += 1;
    Promise.resolve()
      .then(() => saveGoal({ targetRole: next.role, targetCompany: next.company }))
      .catch(() => {
        keep(before);
        setError(SAVE_ERROR);
      });
  };

  return { goal, setGoal, error };
}
