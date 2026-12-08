import wordcar from "@/assets/entry/streetcar-wordcar.png";
import { CARD_AT, LINE, LINE_SPAN, PERSON_H, PERSON_W, STEP } from "./lineGeometry";
import { MobileQr } from "./MobileQr";

/* ══ The streetcar and its six, standing still ════════════
   The phone's welcome as it ends, held (SCRUM-172): the streetcar with its
   name down the side, and six people standing in front of it on the sign-in
   card's top edge. Nothing moves. Signed out it is black and white, the six
   in plain line art; when a sign-in goes through (`warm`), the six take on
   their colours. */

/* The streetcar's frame in the phone's points: the welcome's 200 pt tall
   frame, 522 wide, the streetcar 76 in from its left. --u is one point, so
   the frame scales with the width it is given. */
const FRAME_H = 200;
const u = (pt) => `calc(var(--u) * ${pt})`;
/* the line's own unit: its box's width over the line's span */
const l = (pt) => `calc(var(--l) * ${pt})`;

/* Where the Try us on mobile burst stands, in the scene's box, so that it
   covers nothing (SCRUM-218). In this box the card's left edge is 9.29% in
   (11.41 / 122.82) and its top 73.35% down (the scene comes 26.65% of its
   height down over the card); --vw and --vh are EntryPage's window units.
   - 1360px and wider: as frame 05 draws it, between the headline and the card,
     23px short of the card and 135px below its top, as wide as the gap allows
     (257px at 1440).
   - 922px to 1359px: the headline reaches the card, so it stands smaller in the
     band above the headline, 8px below the top of the page and 8px clear of
     the headline (EntryPage's headline top less 16px tall; 272/228 is its
     height over its width).
   - 768px to 921px (the stacked page): full size, to the right of the headline,
     its right edge on the page's margin and its foot 64px above the streetcar.
   Under 768px MobileQr hides it. */
const BURST_AT = [
  "absolute w-[257px] right-[calc(355px-50*var(--vw))] bottom-[calc(100%+64px)]",
  "min-[922px]:bottom-auto min-[922px]:right-[calc(90.71%+23px)]",
  "min-[922px]:w-[calc((clamp(56px,calc(100*var(--vh)-640px),170px)-16px)*228/272)]",
  "min-[922px]:top-[calc(180px-clamp(150px,calc(100*var(--vh)-560px),232px))]",
  "min-[1360px]:top-[calc(73.35%+135px)] min-[1360px]:w-[clamp(170px,calc(100*var(--vw)-1343px),257px)]",
].join(" ");

/* how long the colours take to come up, as the ground warms */
export const COLOUR_MS = 800;

const byId = (pictures) =>
  Object.fromEntries(
    Object.entries(pictures).map(([path, src]) => [Number(path.match(/(\d+)\.png$/)[1]), src]),
  );
const PLAIN = byId(import.meta.glob("../../assets/peeps/peep-*.png", { eager: true, import: "default" }));
const COLOURED = byId(import.meta.glob("../../assets/entry/line/peep-*.png", { eager: true, import: "default" }));

/**
 * The streetcar with its name down the side. Scales to the width it is given.
 * On the welcome page, in a window at least 768px wide, the Try us on mobile
 * burst (SCRUM-218) stands beside it where it covers nothing (BURST_AT).
 */
export function WelcomeScene({ className }) {
  return (
    <div className={className} style={{ containerType: "inline-size" }}>
      <div className="relative w-full [--u:calc(100cqw/522)]" style={{ height: u(FRAME_H) }}>
        <img
          src={wordcar}
          alt="Streetcar"
          data-turn="car"
          className="absolute max-w-none"
          style={{ left: u(76), top: u(4), width: u(425), height: u(107) }}
        />
      </div>
      <MobileQr className={BURST_AT} />
    </div>
  );
}

/**
 * The six standing in front of the streetcar: plain line art, or in their
 * colours once `warm`. It fills the width it is given, which the card sets to
 * its own less its corner radius each side; it stands on whatever is below
 * it, coming down CARD_AT of the way into it.
 */
export function WelcomeLine({ warm = false, className }) {
  return (
    <div aria-hidden data-testid="welcome-line" className={className} style={{ containerType: "inline-size" }}>
      <div
        className="relative w-full"
        style={{
          "--l": `calc(100cqw / ${LINE_SPAN})`,
          height: l(PERSON_H),
          transform: `translateY(${(1 - CARD_AT) * 100}%)`,
        }}
      >
        {LINE.map((id, i) => (
          <div
            key={id}
            data-testid="line-person"
            className="absolute"
            style={{ left: l(i * STEP), top: 0, width: l(PERSON_W), height: l(PERSON_H) }}
          >
            <img src={PLAIN[id]} alt="" className="absolute inset-0 size-full" />
            <img
              src={COLOURED[id]}
              alt=""
              data-testid="in-colour"
              className="absolute inset-0 size-full transition-opacity ease-out"
              style={{ opacity: warm ? 1 : 0, transitionDuration: `${COLOUR_MS}ms` }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
