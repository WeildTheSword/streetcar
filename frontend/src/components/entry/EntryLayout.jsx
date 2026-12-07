import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import frozenFrame from "@/assets/entry/streetcar-frozen.png";
import person002 from "@/assets/entry/person-002.png";
import person013 from "@/assets/entry/person-013.png";
import person037 from "@/assets/entry/person-037.png";
import person091 from "@/assets/entry/person-091.png";
import person094 from "@/assets/entry/person-094.png";
import person102 from "@/assets/entry/person-102.png";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/* The people framing the card, as the phone's FrozenCrowd stands them: a group
   in each bottom corner turned in towards it, and two further back between
   them. Sizes are the phone's points; --s scales them up on a wide screen.
   Baked with their colours by scripts/bake_entry_art.py. */
const FRAMING = [
  { picture: person037, h: 170, side: "left", x: 112, sink: 10 },
  { picture: person094, h: 170, side: "right", x: 112, sink: 10, mirror: true },
  { picture: person091, h: 200, side: "left", x: 30, sink: 40 },
  { picture: person002, h: 200, side: "right", x: 30, sink: 40, mirror: true },
  { picture: person013, h: 250, side: "left", x: -50, sink: 60 },
  { picture: person102, h: 250, side: "right", x: -50, sink: 60, mirror: true },
];

const scaled = (pt) => `calc(var(--s) * ${pt}px)`;

/** People standing still in the bottom corners, behind everything. */
function FrozenCrowd() {
  return (
    <div
      aria-hidden
      data-testid="frozen-crowd"
      className="pointer-events-none absolute inset-0 overflow-hidden [--s:1] sm:[--s:1.25] xl:[--s:1.4]"
    >
      {FRAMING.map((who) => (
        <img
          key={who.picture}
          src={who.picture}
          alt=""
          className={who.mirror ? "absolute w-auto -scale-x-100" : "absolute w-auto"}
          style={{ height: scaled(who.h), [who.side]: scaled(who.x), bottom: scaled(-who.sink) }}
        />
      ))}
    </div>
  );
}

/**
 * The phone's log-in and create-account screens, laid out for a wide screen:
 * Back and the welcome's frozen frame along the top, the form in the middle
 * of the room, and people standing frozen in the bottom corners around it.
 */
export function EntryLayout({ title, lede, children, footer }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-canvas">
      <FrozenCrowd />
      <header className="relative grid grid-cols-[1fr_auto_1fr] items-center px-6 pt-5 sm:px-10 sm:pt-7">
        <Link
          to="/start"
          className="flex items-center gap-1 justify-self-start rounded-md text-[16px] text-ink outline-none hover:text-ink-2 focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <ChevronLeft className="size-5" strokeWidth={2} />
          Back
        </Link>
        {/* the welcome's last frame: the streetcar and the people in front of it */}
        <img src={frozenFrame} alt="Streetcar" className="h-[68px] w-auto sm:h-[92px]" />
        <span />
      </header>
      <main className="relative flex flex-1 items-center justify-center px-6 pt-8 pb-48 sm:pt-10 sm:pb-56">
        <div className="w-full max-w-[480px]">
          <h1 className="text-[30px] leading-tight font-extrabold tracking-[-0.03em] text-ink sm:text-[40px]">
            {title}
          </h1>
          <p className="mt-1 mb-4 text-[15px] leading-relaxed text-muted-ink sm:mt-2 sm:mb-6 sm:text-[17px]">
            {lede}
          </p>
          {children}
          {footer}
        </div>
      </main>
    </div>
  );
}

/** The form as one white card, as on the phone. */
export function EntryCard({ children, ...rest }) {
  return (
    <div
      className="rounded-[24px] border-[1.2px] border-[#e6e6ef] bg-surface p-4 shadow-[0_10px_20px_rgba(0,0,0,0.08)] sm:rounded-[28px] sm:p-7"
      {...rest}
    >
      {children}
    </div>
  );
}

/** The rule between the ways in through another account and the email form. */
export function OrDivider() {
  return (
    <div aria-hidden className="my-3 flex items-center gap-2.5 sm:my-5">
      <span className="h-px flex-1 bg-[#ecebee]" />
      <span className="text-[12px] tracking-[1px] text-muted-ink-2">OR</span>
      <span className="h-px flex-1 bg-[#ecebee]" />
    </div>
  );
}

/** A labelled input in the phone's style. */
export function EntryField({ id, label, ...input }) {
  return (
    <div className="mb-3.5 flex flex-col gap-1.5 sm:mb-4">
      <Label htmlFor={id} className="text-[13px] font-semibold text-ink-2 sm:text-[14px]">
        {label}
      </Label>
      <Input
        id={id}
        className="h-11 rounded-xl border-[#e7e7e7] bg-surface px-3 text-[15px] text-ink placeholder:text-muted-ink-2 sm:h-12 md:text-[15px]"
        {...input}
      />
    </div>
  );
}

/** The one main action: black, larger than the rest. */
export function EntrySubmit({ children, waiting = false, ...rest }) {
  return (
    <button
      className={cn(
        "mt-0.5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[15.5px] font-semibold text-white transition-colors outline-none hover:bg-ink-2 focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed sm:h-[52px] sm:text-[16px]",
        /* still waiting on what it needs, as the phone dims it */
        waiting ? "opacity-35" : "disabled:opacity-70",
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/** What went wrong, in the phone's red. */
export function EntryError({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="mb-3 text-[14px] leading-5 text-[#b42318]">
      {children}
    </p>
  );
}
