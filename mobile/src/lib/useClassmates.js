import { useEffect, useState } from "react";
import { api } from "./api";

/* Who else has each section on screen saved, for the avatar groups under the
   Courses and Schedule tabs. All the keys on screen go in one request (more
   than the API takes at once are split into requests of 60), sent again when
   the keys change or `refresh` does: the screens pass their saved keys, so a
   heart or an unheart reads the groups afresh. A request that fails leaves
   its sections with nobody shown; the groups are a garnish, never an error. */

/** As ClassmateService.MAX_KEYS on the server. */
export const MAX_KEYS = 60;
const NONE = Object.freeze({});

const isGroup = (g) => g !== null && typeof g === "object" && Array.isArray(g.people);

/** {key: {total, people}} for every key with someone else in it; an empty object until it has loaded. */
export function useClassmates(keys, refresh = "") {
  const signature = [...new Set(keys.filter((k) => k != null && k !== "").map(String))].sort().join("\n");
  const [state, setState] = useState({ signature: null, groups: NONE });

  useEffect(() => {
    if (!signature) return;
    let alive = true;
    const wanted = signature.split("\n");
    const batches = [];
    for (let i = 0; i < wanted.length; i += MAX_KEYS) batches.push(wanted.slice(i, i + MAX_KEYS));
    Promise.all(batches.map((batch) => api.classmates(batch).catch(() => null))).then((answers) => {
      if (!alive) return;
      const groups = {};
      for (const answer of answers) {
        if (answer === null || typeof answer !== "object") continue;
        for (const [key, group] of Object.entries(answer)) if (isGroup(group)) groups[key] = group;
      }
      setState({ signature, groups });
    });
    return () => {
      alive = false;
    };
  }, [signature, refresh]);

  /* the last answer stays up while the next is on its way, so the groups do not blink */
  return signature ? state.groups : NONE;
}
