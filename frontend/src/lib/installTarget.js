/* Which "add Streetcar to your home screen" guide a visitor to /mobile needs
   (SCRUM-235). Pure: it reads only what it is given, so every case can be
   tested with a user agent string. */

/* An iPad asks for the desktop site and calls itself a Mac; only its touch screen gives it away. */
const IOS_DEVICE = /iPhone|iPad|iPod/;
/* Chrome, Firefox, Edge and the Google app on iOS: none of them can add a page to the home screen. */
const IOS_OTHER_BROWSER = /\b(CriOS|FxiOS|EdgiOS|GSA)\//;

/**
 * @returns {"installed" | "ios-safari" | "ios-other" | "android" | "desktop"}
 */
export function installTarget({ userAgent = "", maxTouchPoints = 0, standalone = false } = {}) {
  if (standalone) return "installed";
  const ios = IOS_DEVICE.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  if (ios) return IOS_OTHER_BROWSER.test(userAgent) ? "ios-other" : "ios-safari";
  if (/Android/.test(userAgent)) return "android";
  return "desktop";
}

/** The same question, asked of this browser. */
export function currentInstallTarget(win = globalThis.window) {
  const nav = win?.navigator ?? {};
  const standalone =
    Boolean(win?.matchMedia?.("(display-mode: standalone)")?.matches) || nav.standalone === true;
  return installTarget({ userAgent: nav.userAgent ?? "", maxTouchPoints: nav.maxTouchPoints ?? 0, standalone });
}
