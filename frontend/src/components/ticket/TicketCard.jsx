import { Ticket } from "lucide-react";
import { motion } from "framer-motion";
import wordcar from "@/assets/entry/streetcar-wordcar.png";
import { CharacterFigure } from "@/components/character/CharacterFigure";
import { faceCrop } from "@/components/character/faceCrop";
import { cn } from "@/lib/utils";

/*
 * The Streetcar ticket (SCRUM-214): the Student ID card the onboarding scan
 * prints, as scan2's Option 2 draws it, 459 by 290 on a wide window. The front
 * carries the student's portrait, name, programme and four fields; the back,
 * shown once the card flips, carries their strongest path and its signals.
 */

/**
 * The lines the scan's middle stages read off: what each step does, with no
 * figures or names, since none of it is the student's own data (SCRUM-225).
 */
export const COHORT_DETAIL = "Compared with past cohorts";
export const ALUMNI_DETAIL = "Compared with Tulane alumni paths";
export const SIGNALS_DETAIL = "Signals weighted";

const STRIP = "linear-gradient(90deg, #bfe8cf, #bfddf3, #d9ccf2, #f7c5cc, #fad2b4, #f8e7a6)";
const BACK = "linear-gradient(135deg, #bfddf3 0%, #d9ccf2 48%, #f7c5cc 100%)";

/* the portrait prints over 1.3 s from 0.15 s, as Option 2's does */
const PRINT = { delay: 0.15, duration: 1.3, ease: "linear" };

const initialsOf = (name) =>
  (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

/**
 * The card's photo, 124 by 190: the student's own character, cut to head and
 * shoulders on the Ticket tab's sky blue, or their initials before they have
 * one. `printing` prints it top to bottom, a bright edge running down it, as
 * the scan's card lands.
 */
/* The photo is 124 by 190 and the drawing is drawn 270 tall. Each drawing's
   own face square (faceCrop) is centred across the frame, its middle 86 px down. */
const PHOTO_H = 270;
function photoSpot(peepId) {
  const k = PHOTO_H / 324;
  const face = faceCrop(peepId);
  const half = face.size / 2;
  return { left: 62 - (face.x + half) * k, top: 86 - (face.y + half) * k };
}

export function Portrait({ character, name, printing = false }) {
  return (
    <div className="relative h-[190px] w-[124px] shrink-0 overflow-hidden rounded-[14px] border-2 border-ink bg-[#bfddf3]">
      <motion.div
        className="absolute inset-0"
        initial={printing ? { clipPath: "inset(0 0 100% 0)" } : false}
        animate={{ clipPath: "inset(0 0 0% 0)" }}
        transition={PRINT}
      >
        {character ? (
          <div className="absolute" data-testid="ticket-photo-figure" style={photoSpot(character.peepId)}>
            <CharacterFigure character={character} size={PHOTO_H} />
          </div>
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-[40px] font-black tracking-[-0.04em] text-ink">
            {initialsOf(name)}
          </span>
        )}
      </motion.div>
      {printing && (
        <motion.div
          aria-hidden="true"
          className="absolute inset-x-0 h-[18px] bg-[linear-gradient(rgb(255_255_255/0),rgb(255_255_255/0.95),rgb(255_255_255/0))]"
          initial={{ top: -9, opacity: 1 }}
          animate={{ top: 181, opacity: [1, 1, 0] }}
          transition={PRINT}
        />
      )}
    </div>
  );
}

/**
 * The front of the ticket: the strip with the wordmark and STUDENT, the
 * portrait (printing, when `printing`), the name, `program`, and `rows` of
 * `{ label, value }`, a value being any node. `children` lie over the whole
 * face, for the scan's sheen.
 */
export function TicketFront({ name, program, character, rows, printing = false, className, children }) {
  return (
    <div
      data-testid="ticket-front"
      className={cn("relative overflow-hidden rounded-[20px] border-[2.5px] border-ink bg-white", className)}
    >
      <div
        className="flex h-[50px] items-center justify-between border-b-[2.5px] border-ink px-[18px]"
        style={{ background: STRIP }}
      >
        <img src={wordcar} alt="Streetcar" className="h-[22px] w-auto" />
        <span className="text-[11px] font-extrabold tracking-[0.16em] uppercase">Student</span>
      </div>
      <div className="flex flex-col gap-4 px-[18px] pt-[16px] pb-[18px] sm:flex-row">
        <Portrait character={character} name={name} printing={printing} />
        <div className="min-w-0 flex-1">
          <p className="text-[24px] leading-[1.05] font-black tracking-[-0.035em] text-ink">{name}</p>
          <p className="mt-1 text-[12.5px] text-muted-ink">{program}</p>
          <dl className="mt-3 border-t border-hairline">
            {rows.map(({ label, value }) => (
              <div key={label} className="flex min-h-[30px] border-b border-hairline max-sm:flex-col max-sm:gap-0.5 max-sm:py-1.5 sm:items-center">
                <dt className="shrink-0 text-[10px] font-extrabold tracking-[0.12em] text-muted-ink-2 uppercase sm:w-[92px]">
                  {label}
                </dt>
                <dd className="relative min-h-[20px] min-w-0 flex-1 text-[13.5px] max-sm:w-full leading-[20px] font-semibold text-ink tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      {children}
    </div>
  );
}

/**
 * The back of the ticket: STRONGEST PATH, the path, who it is for, the ticket
 * mark in its ring, and `pills`, the signals behind it (the student's own
 * figures), the last one dark; none when there are none.
 * `children` lie over the face, for the scan's gloss.
 */
export function TicketBack({ path, who, pills, className, children }) {
  return (
    <div
      data-testid="ticket-back"
      className={cn("relative flex flex-col overflow-hidden rounded-[20px] border-[2.5px] border-ink p-[22px]", className)}
      style={{ background: BACK }}
    >
      <div className="flex items-start justify-between gap-4 max-sm:flex-col-reverse">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold tracking-[0.16em] text-ink-2 uppercase">Strongest path</p>
          <p className="mt-2 max-w-[270px] text-[28px] leading-none font-black tracking-[-0.04em] text-ink sm:text-[34px]">
            {path}
          </p>
          <p className="mt-2.5 text-[12.5px] text-ink-2">{who}</p>
        </div>
        <span
          data-testid="ticket-mark"
          aria-hidden="true"
          className="flex size-[76px] shrink-0 items-center justify-center rounded-full border-[2.5px] border-ink bg-white sm:size-[112px]"
        >
          <Ticket className="size-[46px] sm:size-[70px]" strokeWidth={1.5} />
        </span>
      </div>
      {pills.length > 0 && (
        <ul aria-label="Signals" className="mt-auto flex flex-wrap gap-2 pt-4">
          {pills.map((pill, i) => (
            <li
              key={pill}
              className={cn(
                "rounded-full border-2 border-ink px-[11px] py-[5px] text-[12.5px] font-bold whitespace-nowrap",
                i === pills.length - 1 ? "bg-ink text-white" : "bg-white text-ink",
              )}
            >
              {pill}
            </li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}
