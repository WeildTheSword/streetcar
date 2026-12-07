import { MatchDial } from "@/components/student/MatchDial";

/**
 * The hero, as the phone's path deck card: the match dial beside the locked
 * target role, and the adjacent paths under it, each with its fit as a bar.
 */
export function MatchHero({ matchPercent, targetRole, matchBasis, matchSource, adjacentPaths }) {
  return (
    <div data-tour="hero" className="phone-hero grid grid-cols-[132px_1fr] items-center gap-x-7 gap-y-6 p-7">
      <MatchDial percent={matchPercent} size={132} />

      <div>
        <div className="eyebrow">Target role · locked</div>
        <div className="mt-2 text-[30px] leading-tight font-extrabold tracking-[-0.025em] text-ink">
          {targetRole}
        </div>
        <p className="mt-3 max-w-[560px] text-[15px] leading-relaxed text-muted-ink">{matchBasis}</p>
        <p className="mt-2 text-[12.5px] text-muted-ink-2">{matchSource}</p>
      </div>

      <div className="col-span-2 border-t border-hairline pt-5">
        <div className="eyebrow">Adjacent paths</div>
        <div className="mt-3 grid grid-cols-2 gap-x-8 gap-y-3.5">
          {adjacentPaths.map((path) => (
            <div key={path.title}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[14.5px] font-semibold text-ink">{path.title}</span>
                <span className="text-[14px] font-semibold text-ink tnum">{path.fitPercent}% fit</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#eeede9]" aria-hidden="true">
                <div className="h-full rounded-full bg-ink" style={{ width: `${path.fitPercent}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
