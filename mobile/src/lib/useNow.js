import { useEffect, useState } from "react";
import { AppState } from "react-native";

/* how often a countdown moves on: twice a minute keeps "in 12 min" no more than half a minute behind */
export const NOW_TICK_MS = 30_000;

/**
 * The current time in milliseconds, moving on every `intervalMs`, and at once
 * when the app comes back to the foreground (a timer does not run in the background).
 */
export function useNow(intervalMs = NOW_TICK_MS) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, intervalMs);
    const subscription = AppState.addEventListener?.("change", (state) => {
      if (state === "active") tick();
    });
    return () => {
      clearInterval(timer);
      subscription?.remove?.();
    };
  }, [intervalMs]);

  return now;
}
