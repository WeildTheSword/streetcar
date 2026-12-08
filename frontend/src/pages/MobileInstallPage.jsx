import { useState, useSyncExternalStore } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowLeft, Check, Copy, Download, EllipsisVertical, Share, SquarePlus } from "lucide-react";
import wordcar from "@/assets/entry/streetcar-wordcar.png";
/* its own file, never inlined: the same mobile-qr.svg the welcome's burst shows */
import mobileQr from "@/assets/mobile-qr.svg?no-inline";
import { Button } from "@/components/ui/button";
import { currentInstallTarget } from "@/lib/installTarget";

/* ══ MobileInstallPage ═════════════════════════════════════
   /mobile, the page the welcome's QR code opens (SCRUM-235): a guide to
   putting Streetcar on a phone's home screen. An iPhone cannot be asked to
   add a website, so it walks the visitor through Safari's Share menu; an
   Android phone gets Chrome's own install prompt when Chrome offers one,
   and the menu steps when it does not. Already opened from the home screen,
   there is nothing to add, so it goes on to the welcome. */

/* Chrome's install prompt, kept from the moment it is offered. It can come
   before this page has drawn, so it is caught as the app loads, and only on
   /mobile: elsewhere Chrome keeps its own way of offering it. */
let offered = null;
const watchers = new Set();
const offer = (event) => {
  offered = event;
  watchers.forEach((notify) => notify());
};
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    if (window.location.pathname !== "/mobile") return;
    event.preventDefault();
    offer(event);
  });
  window.addEventListener("appinstalled", () => offer(null));
}
const watchOffer = (notify) => {
  watchers.add(notify);
  return () => watchers.delete(notify);
};
const currentOffer = () => offered;

export function MobileInstallPage() {
  const [target] = useState(() => currentInstallTarget());
  if (target === "installed") return <Navigate to="/start" replace />;

  return (
    <div className="relative min-h-dvh">
      <div className="pastel-backdrop" aria-hidden="true" />
      <main
        className="relative mx-auto flex min-h-dvh w-full max-w-[460px] flex-col px-6"
        style={{
          paddingTop: "calc(env(safe-area-inset-top) + 40px)",
          paddingBottom: "calc(env(safe-area-inset-bottom) + 40px)",
        }}
      >
        <img src={wordcar} alt="Streetcar" className="mx-auto h-auto w-[190px]" />
        {target === "ios-safari" && <SafariGuide />}
        {target === "ios-other" && <OtherBrowserGuide />}
        {target === "android" && <AndroidGuide />}
        {target === "desktop" && <DesktopGuide />}
      </main>
    </div>
  );
}

function Heading({ eyebrow, title, children }) {
  return (
    <header className="mt-10 text-center">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-3 text-[32px] leading-[1.12] font-extrabold tracking-[-0.025em] text-ink">{title}</h1>
      {children && <p className="mx-auto mt-4 max-w-[340px] text-[17px] leading-[25px] text-muted-ink">{children}</p>}
    </header>
  );
}

/** The numbered steps, one row each, with what to look for on the right. */
function Steps({ label, steps, className = "mt-8" }) {
  return (
    <ol aria-label={label} className={`phone-card divide-y divide-hairline ${className}`}>
      {steps.map(({ text, hint, icon }, i) => (
        <li key={i} className="flex items-center gap-4 px-5 py-5">
          <span
            aria-hidden
            className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[15px] font-semibold text-white tnum"
          >
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[17px] leading-[24px] text-ink">
              <span className="sr-only">{`Step ${i + 1}: `}</span>
              {text}
            </p>
            {hint && <p className="mt-1 text-[14px] leading-[20px] text-muted-ink">{hint}</p>}
          </div>
          {icon && (
            <span
              aria-hidden
              className="grid size-12 shrink-0 place-items-center rounded-[12px] border border-hairline bg-canvas text-ink"
            >
              {icon}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

const SAFARI_STEPS = [
  {
    text: (
      <>
        Tap <strong className="font-semibold">Share</strong> in Safari&apos;s toolbar.
      </>
    ),
    icon: <Share className="size-6" strokeWidth={1.8} />,
  },
  {
    text: (
      <>
        Tap <strong className="font-semibold">Add to Home Screen</strong>.
      </>
    ),
    hint: "Scroll down the menu if you do not see it.",
    icon: <SquarePlus className="size-6" strokeWidth={1.8} />,
  },
  {
    text: (
      <>
        Tap <strong className="font-semibold">Add</strong>.
      </>
    ),
    icon: <span className="text-[15px] font-semibold">Add</span>,
  },
];

const ANDROID_STEPS = [
  {
    text: (
      <>
        Tap the <strong className="font-semibold">menu</strong> (the three dots).
      </>
    ),
    icon: <EllipsisVertical className="size-6" strokeWidth={1.8} />,
  },
  {
    text: (
      <>
        Tap <strong className="font-semibold">Install app</strong> or{" "}
        <strong className="font-semibold">Add to Home screen</strong>.
      </>
    ),
    icon: <SquarePlus className="size-6" strokeWidth={1.8} />,
  },
  {
    text: (
      <>
        Tap <strong className="font-semibold">Install</strong> to confirm.
      </>
    ),
  },
];

const BIG = "h-[54px] w-full rounded-[14px] text-[16px] [&_svg:not([class*='size-'])]:size-5";

function OpensLikeAnApp() {
  return (
    <p className="mt-6 px-1 text-center text-[16px] leading-[24px] text-muted-ink">
      Then open Streetcar from your home screen. It opens full-screen, like an app.
    </p>
  );
}

function ContinueInBrowser() {
  return (
    <div className="mt-auto pt-10">
      <Button asChild variant="outline" className={BIG}>
        <Link to="/start">Continue in the browser</Link>
      </Button>
    </div>
  );
}

function SafariGuide() {
  return (
    <>
      <Heading eyebrow="On your phone" title="Put Streetcar on your home screen.">
        Three taps in Safari, and it sits beside your other apps.
      </Heading>
      <Steps label="Add Streetcar in Safari" steps={SAFARI_STEPS} />
      <OpensLikeAnApp />
      <ContinueInBrowser />
    </>
  );
}

function OtherBrowserGuide() {
  const [copied, setCopied] = useState(false);
  const link = window.location.href;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <Heading eyebrow="On your phone" title="Open this page in Safari.">
        On iPhone, only Safari can add Streetcar to your home screen.
      </Heading>
      <section aria-label="This page's link" className="phone-card mt-8 p-5">
        <p className="text-[15px] leading-[22px] text-muted-ink">
          Copy the link, then paste it into Safari&apos;s address bar.
        </p>
        <p className="mt-2 text-[15px] leading-[22px] font-medium break-all text-ink">{link}</p>
        <Button type="button" onClick={copy} className={`${BIG} mt-5`}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? "Link copied" : "Copy link"}
        </Button>
      </section>
      <p className="eyebrow mt-10 text-center">Then, in Safari</p>
      <Steps label="Add Streetcar in Safari" steps={SAFARI_STEPS} className="mt-4" />
      <OpensLikeAnApp />
      <ContinueInBrowser />
    </>
  );
}

function AndroidGuide() {
  const prompt = useSyncExternalStore(watchOffer, currentOffer, () => null);
  const [added, setAdded] = useState(false);
  const install = async () => {
    const event = offered;
    if (!event) return;
    offer(null); /* Chrome lets its prompt be shown once */
    await event.prompt();
    const choice = await event.userChoice;
    if (choice?.outcome === "accepted") setAdded(true);
  };

  if (added) {
    return (
      <>
        <Heading eyebrow="On your phone" title="Streetcar is on your home screen.">
          Open it from there. It opens full-screen, like an app.
        </Heading>
        <ContinueInBrowser />
      </>
    );
  }

  return (
    <>
      <Heading eyebrow="On your phone" title="Put Streetcar on your home screen.">
        {prompt
          ? "One tap adds it beside your other apps."
          : "A few taps in your browser's menu, and it sits beside your other apps."}
      </Heading>
      {prompt ? (
        <div className="mt-8">
          <Button type="button" onClick={install} className={BIG}>
            <Download aria-hidden />
            Install Streetcar
          </Button>
        </div>
      ) : (
        <Steps label="Add Streetcar from the menu" steps={ANDROID_STEPS} />
      )}
      <OpensLikeAnApp />
      <ContinueInBrowser />
    </>
  );
}

/* Under 768px the visitor is on a phone the user agent did not give away, and
   a QR code would only ask them to scan their own screen. */
const NARROW = "(max-width: 767px)";
const watchWidth = (notify) => {
  const query = window.matchMedia?.(NARROW);
  query?.addEventListener?.("change", notify);
  return () => query?.removeEventListener?.("change", notify);
};
const narrowNow = () => Boolean(window.matchMedia?.(NARROW)?.matches);

/** A phone browser it could not name: both sets of steps, each under its phone. */
function UnknownPhoneGuide() {
  return (
    <>
      <Heading eyebrow="On your phone" title="Put Streetcar on your home screen.">
        Follow the steps for your phone, and it sits beside your other apps.
      </Heading>
      <section aria-labelledby="steps-iphone" className="mt-10">
        <h2 id="steps-iphone" className="eyebrow text-center">On iPhone</h2>
        <Steps label="On iPhone" steps={SAFARI_STEPS} className="mt-4" />
      </section>
      <section aria-labelledby="steps-android" className="mt-10">
        <h2 id="steps-android" className="eyebrow text-center">On Android</h2>
        <Steps label="On Android" steps={ANDROID_STEPS} className="mt-4" />
      </section>
      <OpensLikeAnApp />
      <ContinueInBrowser />
    </>
  );
}

function DesktopGuide() {
  const narrow = useSyncExternalStore(watchWidth, narrowNow, () => false);
  if (narrow) return <UnknownPhoneGuide />;
  return (
    <>
      <Heading eyebrow="Phone app" title="Open this on your phone.">
        Point your phone&apos;s camera at the code, then put Streetcar on your home screen.
      </Heading>
      <section aria-label="QR code" className="phone-card mt-8 p-6">
        <img
          src={mobileQr}
          alt="QR code that opens this page on your phone"
          className="mx-auto size-[200px]"
        />
        <dl className="mt-6 space-y-4 border-t border-hairline pt-5 text-[15px] leading-[22px]">
          <div>
            <dt className="font-semibold text-ink">iPhone</dt>
            <dd className="text-muted-ink">Open it in Safari, tap Share, then Add to Home Screen.</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">Android</dt>
            <dd className="text-muted-ink">Open it in Chrome, tap the menu, then Install app.</dd>
          </div>
        </dl>
      </section>
      <div className="mt-8">
        <Button asChild variant="outline" className={BIG}>
          <Link to="/start">
            <ArrowLeft aria-hidden />
            Back to Streetcar
          </Link>
        </Button>
      </div>
    </>
  );
}
