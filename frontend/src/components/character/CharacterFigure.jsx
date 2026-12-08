import { cn } from "@/lib/utils";
import { faceCrop } from "./faceCrop";
import { MASKS, PICTURES } from "./peeps";

/*
 * The street crowd's people (Pablo Stanley's Open Peeps, CC0), copied from
 * mobile/assets/peeps: only those a character can be made from, that is,
 * everyone with a skin and a clothes mask. Each picture is 240 by 324, head
 * to waist.
 */
const PICTURE_W = 240;
const PICTURE_H = 324;


/** One part's colour, laid over the picture through that part's mask, as the phone's tintColor does. */
function Tint({ mask, colour }) {
  const image = `url(${mask})`;
  return (
    <span
      className="absolute inset-0"
      style={{
        backgroundColor: colour,
        WebkitMaskImage: image,
        maskImage: image,
        WebkitMaskSize: "100% 100%",
        maskSize: "100% 100%",
      }}
    />
  );
}

/**
 * Someone's character, `size` px tall, drawn as the phone draws it: the
 * picture, then a tinted mask for the skin and one for the clothes. A part
 * with no colour stays white. Nothing is drawn for an unknown person.
 */
export function CharacterFigure({ character, size = 44, className }) {
  const picture = PICTURES[character?.peepId];
  if (!picture) return null;
  return (
    <span
      data-testid="character-figure"
      className={cn("relative block shrink-0", className)}
      style={{ width: (PICTURE_W * size) / PICTURE_H, height: size }}
    >
      <img src={picture} alt="" className="absolute inset-0 size-full" draggable={false} />
      {["skin", "clothes"].map(
        (part) =>
          character[part] &&
          MASKS[part][character.peepId] && (
            <Tint key={part} mask={MASKS[part][character.peepId]} colour={character[part]} />
          ),
      )}
    </span>
  );
}

/** Someone's character cut to their drawing's face and drawn to fill a `size` px square, to sit inside a round, clipping frame. */
export function FaceFigure({ character, size }) {
  const face = faceCrop(character?.peepId);
  const k = size / face.size;
  return (
    <span
      data-testid="face-figure"
      className="absolute block"
      style={{ left: -face.x * k, top: -face.y * k }}
    >
      <CharacterFigure character={character} size={PICTURE_H * k} />
    </span>
  );
}

/**
 * A round frame for a character, cut to the face so it sits in the middle of
 * the circle, or the initials when there is no character to show. Decorative:
 * the name beside it says who.
 */
export function CharacterAvatar({ character, initials, size = 44, className }) {
  const known = PICTURES[character?.peepId] != null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative flex shrink-0 overflow-hidden rounded-full bg-[#efece6]",
        !known && "items-center justify-center bg-[#d7d2c8]",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {known ? (
        <FaceFigure character={character} size={size} />
      ) : (
        <span className="font-semibold text-[#3d3a35]" style={{ fontSize: Math.round(size * 0.36) }}>
          {initials}
        </span>
      )}
    </span>
  );
}
