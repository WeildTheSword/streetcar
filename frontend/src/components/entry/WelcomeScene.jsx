import wordcar from "@/assets/entry/streetcar-wordcar.png";
import { CARD_AT, LINE, LINE_SPAN, PERSON_H, PERSON_W, STEP } from "./lineGeometry";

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

/* how long the colours take to come up, as the ground warms */
export const COLOUR_MS = 800;

const byId = (pictures) =>
  Object.fromEntries(
    Object.entries(pictures).map(([path, src]) => [Number(path.match(/(\d+)\.png$/)[1]), src]),
  );
const PLAIN = byId(import.meta.glob("../../assets/peeps/peep-*.png", { eager: true, import: "default" }));
const COLOURED = byId(import.meta.glob("../../assets/entry/line/peep-*.png", { eager: true, import: "default" }));

/** The streetcar with its name down the side. Scales to the width it is given. */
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
