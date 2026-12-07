/* The people drawings by peep id, and the masks that colour their skin and
   clothes: one bundled copy (src/assets/peeps, from mobile/assets/peeps) for
   everything on the website that draws a character. */

const idOf = (path) => Number(path.match(/-(\d+)\.png$/)[1]);

const byId = (modules) =>
  Object.fromEntries(Object.entries(modules).map(([path, url]) => [idOf(path), url]));

export const PICTURES = byId(import.meta.glob("../../assets/peeps/peep-*.png", { eager: true, import: "default" }));
const SKINS = byId(import.meta.glob("../../assets/peeps/tint/skin-*.png", { eager: true, import: "default" }));
const CLOTHES = byId(import.meta.glob("../../assets/peeps/tint/clothes-*.png", { eager: true, import: "default" }));

export const MASKS = { skin: SKINS, clothes: CLOTHES };
