import { createContext, createElement, useContext, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { api } from "./api";
import { useSession } from "./session";

/* The huddle of the signed-in person's session under way (SCRUM-163), read
   from GET /me/huddle every few seconds while the app is in the foreground,
   so each side sees the other arrive. One provider at the root reads it for
   every screen, tabs and pushed pages alike, so it pins above all of them
   (SCRUM-253). Joining and leaving show at once and are settled by the
   server's answer; a huddle just started is shown at once with `adopt`. */

/** How often the huddle is read again, ms. */
export const HUDDLE_POLL_MS = 4000;

/* the roles a huddle can be held with: an advisor's students, and alumni since SCRUM-216 */
const HUDDLE_ROLES = ["STUDENT", "ADVISOR", "ALUMNI"];

const inForeground = (state) => state !== "background" && state !== "inactive";

const NONE = { huddle: null, toggle: async () => {}, adopt: () => {}, refresh: () => {} };
const HuddleContext = createContext(NONE);

/** { huddle, toggle, adopt, refresh } for `token`'s session, or nothing read while `token` is null. */
function useHuddleReader(token) {
  /* what was read, and for whose session, so another person's never shows */
  const [read, setRead] = useState({ token: null, huddle: null });
  /* a join or leave on its way: a read that crosses it is stale */
  const busy = useRef(false);
  /* bumped by every change made here, so a read begun before it is stale too */
  const changes = useRef(0);
  const readNow = useRef(() => {});

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    let timer = null;
    let reading = false;
    let foreground = inForeground(AppState.currentState);

    const poll = async () => {
      clearTimeout(timer);
      timer = null;
      reading = true;
      const seen = changes.current;
      try {
        const huddle = await api.huddle();
        if (alive && !busy.current && seen === changes.current) setRead({ token, huddle: huddle ?? null });
      } catch {
        /* offline or asleep: keep what was last seen, and look again next time */
      }
      reading = false;
      if (alive && foreground && !timer) timer = setTimeout(poll, HUDDLE_POLL_MS);
    };
    readNow.current = () => {
      if (alive && !reading) poll();
    };

    const watch = AppState.addEventListener("change", (state) => {
      foreground = inForeground(state);
      if (!foreground) {
        clearTimeout(timer);
        timer = null;
      } else if (!timer && !reading) {
        poll();
      }
    });
    poll();
    return () => {
      alive = false;
      clearTimeout(timer);
      watch.remove();
      readNow.current = () => {};
    };
  }, [token]);

  const huddle = read.token === token && token ? read.huddle : null;

  const show = (next) => {
    changes.current += 1;
    setRead({ token, huddle: next ?? null });
  };

  const toggle = async () => {
    if (!huddle) return;
    const going = !huddle.you.joined;
    busy.current = true;
    show({ ...huddle, you: { ...huddle.you, joined: going } });
    try {
      show(going ? await api.joinHuddle() : await api.leaveHuddle());
    } catch (error) {
      /* 404: the session ended in the meantime */
      if (error?.status === 404) show(null);
    } finally {
      busy.current = false;
    }
  };

  const adopt = (next) => {
    if (token) show(next);
  };
  const refresh = () => readNow.current();

  return { huddle, toggle, adopt, refresh };
}

/** Reads the huddle for whoever is signed in with a character, and shares it with every screen. */
export function HuddleProvider({ children }) {
  const { session } = useSession();
  const allowed = session && HUDDLE_ROLES.includes(session.role) && session.hasCharacter !== false;
  const value = useHuddleReader(allowed ? session.token : null);
  return createElement(HuddleContext.Provider, { value }, children);
}

/** { huddle, toggle, adopt(huddle), refresh() }: the huddle under way or null, join or leave it,
 *  show one just started at once, read again now. Outside a HuddleProvider there is none. */
export function useHuddleState() {
  return useContext(HuddleContext);
}
