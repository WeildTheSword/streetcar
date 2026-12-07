import { TINTS } from "../crowd/tints";

/* ══ palette ═════════════════════════════════════════════
   What a character is made from: one of the street crowd's people, and a
   colour for their skin and for their clothes, from the line-picker
   design. null leaves that part white. The names are what a screen reader
   says for each swatch. */

/* the people who can be chosen: everyone with skin and clothes masks */
export const PEEP_IDS = Object.keys(TINTS).map(Number);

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

/* left white */
export const NONE = { name: "None", hex: null };

export const SKIN_SWATCHES = [NONE, ...TONES, ...PASTEL];
export const CLOTHES_SWATCHES = [NONE, ...PASTEL];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** A person and colours chosen at random, as Shuffle and a first visit give. */
export function randomCharacter() {
  return { peepId: pick(PEEP_IDS), skin: pick(SKIN_SWATCHES).hex, clothes: pick(CLOTHES_SWATCHES).hex };
}
