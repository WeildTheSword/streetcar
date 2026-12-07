import { MASKS, PICTURES } from "./peeps";

/* ══ palette ═════════════════════════════════════════════
   What a character is made from, the same as the phone's
   (mobile/src/components/character/palette.js): one of the street crowd's
   people, and a colour for their skin and for their clothes. null leaves
   that part white. The names are what a screen reader says for each swatch. */

/** The people who can be chosen: everyone with a skin and a clothes mask. */
export const PEEP_IDS = Object.keys(PICTURES)
  .map(Number)
  .filter((id) => MASKS.skin[id] && MASKS.clothes[id])
  .sort((a, b) => a - b);

export const TONES = [
  { name: "Porcelain", hex: "#f9e3d3" },
  { name: "Shell", hex: "#f1cdb3" },
  { name: "Honey", hex: "#e3b394" },
  { name: "Caramel", hex: "#cf9a7a" },
  { name: "Cocoa", hex: "#b4805f" },
  { name: "Chestnut", hex: "#926349" },
];

export const PASTEL = [
  { name: "Blush", hex: "#f7c5cc" },
  { name: "Peach", hex: "#fad2b4" },
  { name: "Apricot", hex: "#f5be9a" },
  { name: "Butter", hex: "#f8e7a6" },
  { name: "Mint", hex: "#bfe8cf" },
  { name: "Sage", hex: "#cfe3c8" },
  { name: "Sky", hex: "#bfddf3" },
  { name: "Periwinkle", hex: "#c9cff5" },
  { name: "Lavender", hex: "#d9ccf2" },
  { name: "Lilac", hex: "#ebc5e6" },
];

/** Left white. */
export const NONE = { name: "None", hex: null };

export const SKIN_SWATCHES = [NONE, ...TONES, ...PASTEL];
export const CLOTHES_SWATCHES = [NONE, ...PASTEL];

const pick = (list, random) => list[Math.floor(random() * list.length)];

/** A person and colours chosen at random, as Shuffle and a first visit give. */
export function randomCharacter(random = Math.random) {
  return {
    peepId: pick(PEEP_IDS, random),
    skin: pick(SKIN_SWATCHES, random).hex,
    clothes: pick(CLOTHES_SWATCHES, random).hex,
  };
}
