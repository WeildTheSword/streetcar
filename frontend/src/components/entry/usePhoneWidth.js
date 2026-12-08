import { useSyncExternalStore } from "react";

/* Tailwind's md breakpoint: narrower than this is a phone (SCRUM-234) */
const WIDE = "(min-width: 768px)";

function subscribe(onChange) {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener?.("change", onChange);
  return () => query?.removeEventListener?.("change", onChange);
}

/* a window that cannot say how wide it is counts as wide, so the page stays as it was */
const narrow = () => {
  const query = window.matchMedia?.(WIDE);
  return query ? !query.matches : false;
};

/** Whether the window is phone width, under 768px, kept up to date as it changes. */
export function usePhoneWidth() {
  return useSyncExternalStore(subscribe, narrow, () => false);
}
