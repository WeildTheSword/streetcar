import { cn } from "@/lib/utils";
import { CharacterFigure } from "./CharacterFigure";
import { fallbackPeep } from "./fallbackPeep";
import { PEEP_IDS } from "./palette";

/* The part of a 240 by 324 drawing that is head and shoulders, as the phone's
   badges cut it (mobile/src/components/PathDeck.js). */
const HEAD = { x: 40, y: 30, size: 170 };
const PICTURE_H = 324;

/**
 * An alumnus as a round icon, head and shoulders, drawn from the street crowd
 * as the character page draws it. Without a character they get a drawing
 * picked from their id or name, with no colour. Labelled with their name.
 */
export function AlumniIcon({ name, id, character, size = 32, className }) {
  const shown = character?.peepId != null && PEEP_IDS.includes(character.peepId)
    ? character
    : { peepId: fallbackPeep(id, name), skin: null, clothes: null };
  const k = size / HEAD.size;
  return (
    <span
      role="img"
      aria-label={name}
      className={cn("relative block shrink-0 overflow-hidden rounded-full bg-[#efece6]", className)}
      style={{ width: size, height: size }}
    >
      <span className="absolute" style={{ left: -HEAD.x * k, top: -HEAD.y * k }}>
        <CharacterFigure character={shown} size={PICTURE_H * k} />
      </span>
    </span>
  );
}
