import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A page heading in the phone's look: a bold title, a muted one-line lede, optional actions. */
export function PageHeading({ title, lede, children }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] leading-tight font-bold tracking-[-0.02em] text-ink">{title}</h1>
        {lede && <p className="mt-1.5 text-[15px] text-muted-ink">{lede}</p>}
      </div>
      {children}
    </div>
  );
}

/** The phone's card: white, a hairline, its heading in small capitals, any count to the right. */
export function Panel({ title, meta, className, children }) {
  return (
    <section className={cn("phone-card p-5", className)}>
      {title && (
        <div className="mb-3.5 flex items-baseline justify-between gap-3">
          <h2 className="eyebrow">{title}</h2>
          {meta && <span className="text-[12.5px] text-muted-ink-2">{meta}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

/** The round initials badge used across the console. */
export function Initials({ children }) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#d7d2c8] text-[11px] font-semibold text-[#3d3a35]">
      {children}
    </span>
  );
}

const PILL_TONES = {
  muted: "bg-hairline/70 text-muted-ink",
  mint: "bg-mint/12 text-[#047857]",
  amber: "bg-amber/15 text-[#92400e]",
  rose: "bg-rose/10 text-rose",
  sky: "bg-sky/12 text-[#0369a1]",
  violet: "bg-violet/10 text-violet",
};

/** A small pill, for tags and statuses, as the phone's. Muted unless given a `tone`. */
export function Pill({ tone = "muted", children }) {
  return (
    <span className={cn("rounded-md px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap", PILL_TONES[tone] ?? PILL_TONES.muted)}>
      {children}
    </span>
  );
}

/** One headline number with its label, for the stat rows at the top of a page. */
export function StatTile({ label, value, hint }) {
  return (
    <div className="phone-card px-5 py-4">
      <div className="eyebrow">{label}</div>
      <div className="mt-2 text-[28px] leading-none font-bold tracking-[-0.02em] text-ink tnum">{value}</div>
      {hint && <div className="mt-2 text-[12.5px] text-muted-ink">{hint}</div>}
    </div>
  );
}

/**
 * A labelled horizontal bar, its width relative to `max`. A CSS stand-in for a
 * bar chart. `display` replaces the number shown, as in "79%".
 */
export function BarRow({ label, value, max, display, detail, highlight = false }) {
  const width = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <li className="grid grid-cols-[170px_1fr_auto] items-center gap-3 py-2">
      <span className={cn("truncate text-[14px] font-medium text-ink-2", highlight && "font-semibold text-ink")}>{label}</span>
      <span className="h-1.5 rounded-full bg-[#eeede9]" aria-hidden="true">
        <span
          className={cn("block h-1.5 rounded-full", highlight ? "bg-burgundy" : "bg-ink")}
          style={{ width: `${width}%` }}
        />
      </span>
      <span className="min-w-[2ch] text-right text-[14px] font-semibold text-ink tnum">
        {display ?? value}
        {detail && <span className="ml-1.5 text-[11.5px] text-muted-ink">{detail}</span>}
      </span>
    </li>
  );
}

/** A failed load: the message, and a button to try again. */
export function LoadError({ message, onRetry, className }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <p role="alert" className="text-[14px] text-rose">{message}</p>
      {onRetry && (
        <Button type="button" variant="outline" onClick={onRetry} className="h-8 text-[13px]">
          Try again
        </Button>
      )}
    </div>
  );
}

/** The column headings of a console table. */
export function TableHead({ headings }) {
  return (
    <thead>
      <tr className="border-b border-hairline text-left">
        {headings.map((heading) => (
          <th
            key={heading}
            className="eyebrow pb-2.5 pr-3 last:pr-0"
          >
            {heading}
          </th>
        ))}
      </tr>
    </thead>
  );
}
