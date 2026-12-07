import { cn } from "@/lib/utils";
import { FaceFigure } from "./CharacterFigure";
import { fallbackPeep } from "./fallbackPeep";
import { PEEP_IDS } from "./palette";

/**
 * An alumnus as a round icon, cut to the face, drawn from the street crowd
 * as the character page draws it. Without a character they get a drawing
 * picked from their id or name, with no colour. Labelled with their name.
 */
export function AlumniIcon({ name, id, character, size = 32, className }) {
  const shown = character?.peepId != null && PEEP_IDS.includes(character.peepId)
    ? character
    : { peepId: fallbackPeep(id, name), skin: null, clothes: null };
  return (
    <span
      role="img"
      aria-label={name}
      className={cn("relative block shrink-0 overflow-hidden rounded-full bg-[#efece6]", className)}
      style={{ width: size, height: size }}
    >
      <FaceFigure character={shown} size={size} />
    </span>
  );
}
