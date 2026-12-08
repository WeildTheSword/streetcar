/* Registers public/service-worker.js once the page has loaded, so a phone
   can install the site to its home screen (SCRUM-233). Only production
   builds register it: a worker caching the dev server's files would get
   in the way of hot reload. */
export function registerServiceWorker({ enabled = import.meta.env.PROD, nav = globalThis.navigator, win = globalThis.window } = {}) {
  if (!enabled || !nav || !("serviceWorker" in nav) || !win) return false;
  win.addEventListener("load", () => {
    nav.serviceWorker.register("/service-worker.js").catch(() => {
      /* The site works the same without it; only installing and offline opening need it. */
    });
  });
  return true;
}
