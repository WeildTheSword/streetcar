/* ══ tints ═══════════════════════════════════════════════
   For each walker, two masks the size of their picture: white where
   their skin is, and where their clothes are, cut from the drawing's
   own light areas along its outlines and checked by eye. Drawn
   over the picture with a tintColor, they colour that part and leave
   the lines alone. Hair, highlights and anything held stay white. */

export const TINTS = {
  1: { skin: require("../../../assets/peeps/tint/skin-001.png"), clothes: require("../../../assets/peeps/tint/clothes-001.png") },
  2: { skin: require("../../../assets/peeps/tint/skin-002.png"), clothes: require("../../../assets/peeps/tint/clothes-002.png") },
  4: { skin: require("../../../assets/peeps/tint/skin-004.png"), clothes: require("../../../assets/peeps/tint/clothes-004.png") },
  13: { skin: require("../../../assets/peeps/tint/skin-013.png"), clothes: require("../../../assets/peeps/tint/clothes-013.png") },
  20: { skin: require("../../../assets/peeps/tint/skin-020.png"), clothes: require("../../../assets/peeps/tint/clothes-020.png") },
  22: { skin: require("../../../assets/peeps/tint/skin-022.png"), clothes: require("../../../assets/peeps/tint/clothes-022.png") },
  23: { skin: require("../../../assets/peeps/tint/skin-023.png"), clothes: require("../../../assets/peeps/tint/clothes-023.png") },
  26: { skin: require("../../../assets/peeps/tint/skin-026.png"), clothes: require("../../../assets/peeps/tint/clothes-026.png") },
  35: { skin: require("../../../assets/peeps/tint/skin-035.png"), clothes: require("../../../assets/peeps/tint/clothes-035.png") },
  37: { skin: require("../../../assets/peeps/tint/skin-037.png"), clothes: require("../../../assets/peeps/tint/clothes-037.png") },
  42: { skin: require("../../../assets/peeps/tint/skin-042.png"), clothes: require("../../../assets/peeps/tint/clothes-042.png") },
  44: { skin: require("../../../assets/peeps/tint/skin-044.png"), clothes: require("../../../assets/peeps/tint/clothes-044.png") },
  45: { skin: require("../../../assets/peeps/tint/skin-045.png"), clothes: require("../../../assets/peeps/tint/clothes-045.png") },
  48: { skin: require("../../../assets/peeps/tint/skin-048.png"), clothes: require("../../../assets/peeps/tint/clothes-048.png") },
  54: { skin: require("../../../assets/peeps/tint/skin-054.png"), clothes: require("../../../assets/peeps/tint/clothes-054.png") },
  68: { skin: require("../../../assets/peeps/tint/skin-068.png"), clothes: require("../../../assets/peeps/tint/clothes-068.png") },
  69: { skin: require("../../../assets/peeps/tint/skin-069.png"), clothes: require("../../../assets/peeps/tint/clothes-069.png") },
  71: { skin: require("../../../assets/peeps/tint/skin-071.png"), clothes: require("../../../assets/peeps/tint/clothes-071.png") },
  78: { skin: require("../../../assets/peeps/tint/skin-078.png"), clothes: require("../../../assets/peeps/tint/clothes-078.png") },
  81: { skin: require("../../../assets/peeps/tint/skin-081.png"), clothes: require("../../../assets/peeps/tint/clothes-081.png") },
  91: { skin: require("../../../assets/peeps/tint/skin-091.png"), clothes: require("../../../assets/peeps/tint/clothes-091.png") },
  94: { skin: require("../../../assets/peeps/tint/skin-094.png"), clothes: require("../../../assets/peeps/tint/clothes-094.png") },
  98: { skin: require("../../../assets/peeps/tint/skin-098.png"), clothes: require("../../../assets/peeps/tint/clothes-098.png") },
  102: { skin: require("../../../assets/peeps/tint/skin-102.png"), clothes: require("../../../assets/peeps/tint/clothes-102.png") },
  105: { skin: require("../../../assets/peeps/tint/skin-105.png"), clothes: require("../../../assets/peeps/tint/clothes-105.png") },
};
