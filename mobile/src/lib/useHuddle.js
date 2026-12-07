import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { api } from "./api";

/* The huddle of the signed-in person's appointment under way (SCRUM-163),
   read from GET /me/huddle every few seconds while the app is in the
   foreground, so each side sees the other arrive. `token` is the session's,
   or null to read nothing (signed out, or a role with no huddle). Joining and
   leaving show at once and are settled by the server's answer. */

/** How often the huddle is read again, ms. */
export const HUDDLE_POLL_MS = 4000;

const inForeground = (state) => state !== "background" && state !== "inactive";

/** [huddle, toggle]: huddle is the API's, or null when none is under way; toggle joins or leaves. */
export function useHuddle(token) {
  /* what was read, and for whose session, so another person's never shows */
  const [read, setRead] = useState({ token: null, huddle: null });
  /* a join or leave on its way: a read that crosses it is stale */
  const busy = useRef(false);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    let timer = null;
    let reading = false;
    let foreground = inForeground(AppState.currentState);

    const poll = async () => {
      timer = null;
      reading = true;
      try {
        const huddle = await api.huddle();
        if (alive && !busy.current) setRead({ token, huddle: huddle ?? null });
      } catch {
        /* offline or asleep: keep what was last seen, and look again next time */
      }
      reading = false;
      if (alive && foreground) timer = setTimeout(poll, HUDDLE_POLL_MS);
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
    };
  }, [token]);

  const huddle = read.token === token && token ? read.huddle : null;

  const toggle = async () => {
    if (!huddle) return;
    const going = !huddle.you.joined;
    busy.current = true;
    setRead({ token, huddle: { ...huddle, you: { ...huddle.you, joined: going } } });
    try {
      const answer = going ? await api.joinHuddle() : await api.leaveHuddle();
      setRead({ token, huddle: answer ?? null });
    } catch (error) {
      /* 404: the session ended in the meantime */
      if (error?.status === 404) setRead({ token, huddle: null });
    } finally {
      busy.current = false;
    }
  };

  return [huddle, toggle];
}
