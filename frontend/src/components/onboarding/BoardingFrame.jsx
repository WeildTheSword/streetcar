import { Check } from "lucide-react";
import wordcar from "@/assets/entry/streetcar-wordcar.png";
import { cn } from "@/lib/utils";
import { ShotgunStreet } from "./ShotgunStreet";

/* the transfer's tear-off tabs, one a step, each in its pastel while it is the current one */
const TABS = [
  ["Profile", "#bfe8cf"],
  ["Transcript", "#f7c5cc"],
  ["Fingerprint", "#bfddf3"],
];

/**
 * The streetcar transfer that holds an onboarding step (SCRUM-179): a column
 * of tear-off tabs down its left side, one a step, the steps before `step`
 * ticked off and `step` (from 0) in its colour, then a perforation, and the
 * step's own content under a TRANSFER header.
 */
export function TransferSlip({ step, children }) {
  return (
    <div
      data-testid="transfer-slip"
      className="relative z-10 grid grid-cols-[72px_minmax(0,1fr)] overflow-hidden rounded-[24px] border-[2.5px] border-ink bg-surface shadow-[0_24px_60px_rgba(15,16,17,0.12)] sm:grid-cols-[104px_minmax(0,1fr)]"
    >
      <ol aria-label="Steps" className="grid grid-rows-3 border-r-[3px] border-dashed border-ink">
        {TABS.map(([name, colour], i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li
              key={name}
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-1 text-[10px] font-extrabold tracking-[0.1em] uppercase sm:text-[11.5px]",
                i < TABS.length - 1 && "border-b-[2.5px] border-ink",
                !done && !current && "text-muted-ink",
              )}
              style={{ background: done ? TABS[0][1] : current ? colour : "#fff" }}
            >
              {done ? (
                <Check className="size-7" strokeWidth={3} aria-hidden />
              ) : (
                <span aria-hidden className="text-[34px] leading-none font-black sm:text-[42px]">
                  {i + 1}
                </span>
              )}
              <span>
                {name}
                {done && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="min-w-0 px-5 py-7 sm:px-9 sm:py-9">
        <div className="flex justify-between text-[11px] font-extrabold tracking-[0.14em] text-muted-ink sm:text-[12px]">
          <span>TRANSFER</span>
          <span>NO. {String(step + 1).padStart(4, "0")}</span>
        </div>
        <div className="mt-3 mb-6 h-[2.5px] bg-ink" />
        {children}
      </div>
    </div>
  );
}

/**
 * The onboarding page around a step (SCRUM-179, the product owner's pick of
 * two mockups put together): the pastel ground, "ALL ABOARD." with the
 * streetcar on the left, the step on a TransferSlip on the right, and a
 * street of shotgun houses along the bottom, the streetcar driving slowly
 * along its track. A narrow window stacks them.
 * `lede` is the line under the hero.
 */
export function BoardingFrame({ step, lede, children }) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pastel-backdrop" aria-hidden="true" />
      <ShotgunStreet height={220} className="absolute inset-x-0 bottom-0" />
      {/* the streetcar on the track, driving slowly along it (index.css, .boarding-car) */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[14px] h-[70px] overflow-hidden">
        <img src={wordcar} alt="" data-testid="riding-car" className="boarding-car absolute bottom-0 w-[260px]" />
      </div>
      <div className="relative mx-auto flex min-h-screen max-w-[1440px] flex-col gap-8 px-5 pt-8 pb-[200px] sm:px-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,640px)] lg:items-start lg:gap-14 lg:px-[clamp(3rem,7vw,120px)] lg:pt-14 lg:pb-[170px]">
        <div className="lg:pt-6">
          <img src={wordcar} alt="Streetcar" className="w-[min(70vw,300px)] lg:w-[min(32vw,440px)]" />
          <p
            aria-hidden
            className="mt-6 text-[min(16vw,64px)] leading-[0.95] font-black tracking-[-0.04em] text-ink lg:mt-10 lg:text-[min(8vw,104px)]"
          >
            ALL
            <br />
            ABOARD.
          </p>
          <p className="mt-4 max-w-[440px] text-[16px] leading-[1.45] text-muted-ink lg:mt-6 lg:text-[19px]">{lede}</p>
        </div>
        <TransferSlip step={step}>{children}</TransferSlip>
      </div>
    </div>
  );
}
