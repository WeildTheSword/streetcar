import { useEffect, useState } from "react";

/* how often a countdown moves on: twice a minute keeps "in 12 min" no more than half a minute behind */
export const NOW_TICK_MS = 30_000;

/**
 * The current time in milliseconds, moving on every `intervalMs`, and at once
 * when the tab is shown again (a hidden tab's timers are slowed down).
 */
export function useNow(intervalMs = NOW_TICK_MS) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, intervalMs);
    const onShow = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [intervalMs]);

  return now;
}
