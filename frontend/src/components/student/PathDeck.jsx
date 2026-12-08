import { useMemo, useState } from "react";
import { FaceFigure } from "@/components/character/CharacterFigure";
import { FirmMark } from "@/components/FirmMark";
import { dealPaths, firmWhy, retitleTarget } from "@/lib/paths";

/* The phone's path card (mobile/src/components/PathDeck.js) for the website:
   the target role and the paths next to it as a deck of cards, best fit
   first. The phone swipes; here the buttons or the arrow keys turn it. */

/* the pastels of the welcome's line, one per card in turn */
const PASTELS = ["#BFE8CF", "#BFDDF3", "#F7C5CC", "#F8E7A6", "#D9CCF2", "#FAD2B4"];
/* how many cards show, and how each further one sits behind the last */
const SHOWN = 3;
const BEHIND_Y = 12;
const BEHIND_SCALE = 0.05;
/* the card without firms, and each firm's box */
const CARD_BASE_H = 168;
const FIRM_H = 52;
const FIRMS_SHOWN = 3;
const FIRM_EDGE = 13;
/* the pill on the top firm: a ranking, not a promise */
const ODDS = { label: "Best odds", className: "text-[#0a7a52] bg-[#E7F7EE]" };

/* who stands for each role (the phone's), and anyone else in turn */
const ROLE_PEOPLE = {
  "Investment Banker": 105,
  "Investment Banking Analyst": 105,
  "Private Equity Analyst": 44,
  "M&A Consultant": 20,
  "Corporate Strategy": 37,
  "Hedge Fund Research": 54,
};
const ANYONE = [13, 44, 20, 37, 54];
const BADGE = 52;

const ORDINAL = ["Best", "2nd best", "3rd best", "4th best", "5th best", "6th best", "7th best"];

/** Someone who looks the part, cut to the face, their skin the card's pastel. */
function Person({ id, tint }) {
  return (
    <span
      data-testid="path-person"
      aria-hidden="true"
      className="relative block shrink-0 overflow-hidden rounded-full"
      style={{ width: BADGE, height: BADGE, backgroundColor: tint }}
    >
      <FaceFigure character={{ peepId: id, skin: tint }} size={BADGE} />
    </span>
  );
}

function Card({ card, count, next, isGoal }) {
  return (
    <>
      <div className="flex items-center gap-3">
        <Person id={ROLE_PEOPLE[card.title] ?? ANYONE[card.n % ANYONE.length]} tint={card.tint} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-muted-ink">
              {card.n === 0 ? "Best current fit" : `${ORDINAL[card.n] ?? `${card.n + 1}th best`} fit`}
            </span>
            {isGoal && (
              <span
                data-testid="your-target"
                className="rounded-full bg-[#F8E7A6] px-[7px] py-0.5 text-[11px] font-bold text-ink"
              >
                Your target
              </span>
            )}
          </div>
          <h3 className="mt-0.5 line-clamp-2 text-[22px] leading-[26px] font-extrabold tracking-[-0.03em] text-ink">
            {card.title}
          </h3>
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-[28px] font-extrabold tracking-[-0.02em] text-ink tnum">
          {card.percent}
          <span className="text-[17px] font-bold tracking-normal">%</span>
        </span>
        <span className="text-[15px] text-muted-ink">match</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-[3px] bg-[#eeede9]" aria-hidden="true">
        <div
          className={`h-full rounded-[3px] ${card.target ? "bg-mint" : "bg-ink"}`}
          style={{ width: `${card.percent}%` }}
        />
      </div>
      {card.firms?.length > 0 && (
        <div data-testid="path-firms" className="mt-3.5 flex flex-col gap-2">
          <span className="text-[12px] font-semibold text-muted-ink">Most likely to take you</span>
          <ul
            aria-label={`Most likely to take you: ${card.firms.map((f) => `${f.name}, ${firmWhy(f)}`).join("; then ")}`}
            className="relative"
            style={{ height: FIRM_H + FIRM_EDGE * (Math.min(card.firms.length, FIRMS_SHOWN) - 1) }}
          >
            {card.firms.slice(0, FIRMS_SHOWN).map((firm, i) => (
              <li
                key={firm.name}
                className="absolute inset-x-0 flex items-center gap-2.5 rounded-xl border border-[#ebeae6] bg-surface px-3.5 shadow-[0_3px_6px_rgb(0_0_0/0.05)]"
                style={{ top: FIRM_EDGE * i, height: FIRM_H, zIndex: FIRMS_SHOWN - i, transform: `scale(${1 - i * 0.05})` }}
              >
                {/* under the top one, only the edge shows */}
                {i === 0 && (
                  <>
                    <FirmMark name={firm.name} mark={firm.mark} className="rounded-[7px] bg-ink" />
                    <span className="text-[12px] text-muted-ink">{firmWhy(firm)}</span>
                    <span className={`ml-auto rounded-full px-[9px] py-1 text-[11px] font-bold ${ODDS.className}`}>
                      {ODDS.label}
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* where this card is in the deck, and the role after it */}
      <div className="mt-3.5 flex items-center justify-between gap-3">
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={`h-1.5 rounded-[3px] ${i === card.n ? "w-[18px] bg-ink" : "w-1.5 bg-[#dddcd7]"}`} />
          ))}
        </div>
        {next && (
          <span className="truncate text-[12.5px] text-muted-ink">
            Next: {next.title}, {next.percent}%
          </span>
        )}
      </div>
    </>
  );
}

/** The deck. `portal` is the student's portal, as GET /students/{id} returns it; `goalRole` the role they chose. */
export function PathDeck({ portal, goalRole }) {
  const cards = useMemo(
    () => retitleTarget(dealPaths(portal), goalRole).map((c, i) => ({ ...c, n: i, tint: PASTELS[i % PASTELS.length] })),
    [portal, goalRole],
  );
  /* the card on top, as a place in `cards` */
  const [at, setAt] = useState(0);
  if (cards.length === 0) return null;

  const step = (by) => setAt((i) => (i + by + cards.length) % cards.length);
  const onKeyDown = (event) => {
    if (event.key === "ArrowRight") step(1);
    else if (event.key === "ArrowLeft") step(-1);
    else return;
    event.preventDefault();
  };

  const mostFirms = Math.max(0, ...cards.map((c) => c.firms?.length ?? 0));
  const cardH = CARD_BASE_H + (mostFirms > 0 ? 36 + FIRM_H + FIRM_EDGE * (Math.min(mostFirms, FIRMS_SHOWN) - 1) : 0);
  const shown = Array.from({ length: Math.min(SHOWN, cards.length) }, (_, d) => cards[(at + d) % cards.length]);
  const top = cards[at % cards.length];
  const arrow =
    "grid size-9 place-items-center rounded-full border border-hairline-strong bg-surface text-[16px] text-ink hover:bg-canvas";

  return (
    <div data-tour="hero" className="max-w-[560px]">
      <div className="mb-2.5 flex items-center justify-between pl-1">
        <span className="eyebrow">Roles by current fit</span>
        <div className="flex gap-2">
          <button type="button" aria-label="Previous path" onClick={() => step(-1)} className={arrow}>
            <span aria-hidden="true">‹</span>
          </button>
          <button type="button" aria-label="Next path" onClick={() => step(1)} className={arrow}>
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </div>
      <div
        role="group"
        aria-label="Career paths"
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="relative rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
        style={{ height: cardH + BEHIND_Y * (SHOWN - 1) }}
      >
        <span className="sr-only" aria-live="polite">
          {`${top.title}, ${top.percent}% match, ${at + 1} of ${cards.length}`}
        </span>
        {/* drawn back to front, the top card last */}
        {shown
          .map((card, depth) => (
            <div
              key={card.n}
              data-testid={depth === 0 ? "path-card-top" : "path-card"}
              aria-hidden={depth === 0 ? undefined : "true"}
              inert={depth === 0 ? undefined : true}
              className="absolute inset-x-0 top-0 rounded-3xl border-[1.2px] border-[#e6e6ef] bg-surface p-5 shadow-[0_8px_18px_rgb(0_0_0/0.08)] transition-transform duration-300 ease-streetcar"
              style={{
                height: cardH,
                zIndex: SHOWN - depth,
                transform: `translateY(${depth * BEHIND_Y}px) scale(${1 - depth * BEHIND_SCALE})`,
              }}
            >
              <Card
                card={card}
                count={cards.length}
                next={cards.length > 1 ? cards[(card.n + 1) % cards.length] : null}
                isGoal={card.title === goalRole}
              />
            </div>
          ))
          .reverse()}
      </div>
      {/* for an adjacent path, how far it is from the target, in one quiet line under the deck
          (the target's own line was the demo profile's sample sentence, shown to everyone: SCRUM-236) */}
      {!top.target && (
        <p data-testid="path-why" className="mt-2.5 mb-1.5 px-1 text-[14px] leading-5 text-muted-ink">
          {`${Math.abs(cards[0].percent - top.percent)} points from your target role, with skills that carry over.`}
        </p>
      )}
    </div>
  );
}
