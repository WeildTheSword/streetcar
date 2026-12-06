/* ══ People ═══════════════════════════════════════════════
   Everyone who can be drawn in the crowd, one entry per picture, in the
   order of the files in assets/peeps. The pictures are Pablo Stanley's
   Open Peeps (CC0), cut from the sheet Skiper UI's skiper39 uses into
   one image each, head to waist, 240 by 324.

   - picture: the image, a static require as React Native needs;
   - facing: "right" when the person looks toward the viewer's right,
     "front" when they look straight out of the picture;
   - walks: whether they may walk by. Only someone who looks one way
     can: a person facing the viewer would slide sideways like a
     cardboard cutout;
   - why: for someone who does not walk, the reason. Besides facing the
     viewer, people are left out when they are not smiling or neutral,
     when their eyes are not a plain pair (an eye patch, one eye, three,
     shut, heart eyes), or when they hold a knife.

   Judged by looking at every picture on contact sheets, not by measuring
   them. Nobody here looks to the viewer's left, so a walker going left is
   always drawn mirrored. */

export const PICTURE_W = 240;
export const PICTURE_H = 324;

export const PEOPLE = [
  { id: 0, picture: require("../../../assets/peeps/peep-000.png"), facing: "right", walks: false, why: "scowls" },
  { id: 1, picture: require("../../../assets/peeps/peep-001.png"), facing: "right", walks: true },
  { id: 2, picture: require("../../../assets/peeps/peep-002.png"), facing: "right", walks: true },
  { id: 3, picture: require("../../../assets/peeps/peep-003.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 4, picture: require("../../../assets/peeps/peep-004.png"), facing: "right", walks: true },
  { id: 5, picture: require("../../../assets/peeps/peep-005.png"), facing: "right", walks: false, why: "eye patch, gritted teeth" },
  { id: 6, picture: require("../../../assets/peeps/peep-006.png"), facing: "right", walks: false, why: "frowns at a phone" },
  { id: 7, picture: require("../../../assets/peeps/peep-007.png"), facing: "right", walks: false, why: "eye patch" },
  { id: 8, picture: require("../../../assets/peeps/peep-008.png"), facing: "right", walks: false, why: "worried" },
  { id: 9, picture: require("../../../assets/peeps/peep-009.png"), facing: "right", walks: false, why: "worried, mouth open" },
  { id: 10, picture: require("../../../assets/peeps/peep-010.png"), facing: "front", walks: false, why: "scowls and shrugs" },
  { id: 11, picture: require("../../../assets/peeps/peep-011.png"), facing: "right", walks: false, why: "the same face as 1" },
  { id: 12, picture: require("../../../assets/peeps/peep-012.png"), facing: "front", walks: false, why: "scowls behind dark glasses" },
  { id: 13, picture: require("../../../assets/peeps/peep-013.png"), facing: "right", walks: true },
  { id: 14, picture: require("../../../assets/peeps/peep-014.png"), facing: "front", walks: false, why: "eyes shut, laughing" },
  { id: 15, picture: require("../../../assets/peeps/peep-015.png"), facing: "front", walks: false, why: "worried" },
  { id: 16, picture: require("../../../assets/peeps/peep-016.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 17, picture: require("../../../assets/peeps/peep-017.png"), facing: "right", walks: false, why: "holds a knife" },
  { id: 18, picture: require("../../../assets/peeps/peep-018.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 19, picture: require("../../../assets/peeps/peep-019.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 20, picture: require("../../../assets/peeps/peep-020.png"), facing: "right", walks: true },
  { id: 21, picture: require("../../../assets/peeps/peep-021.png"), facing: "right", walks: false, why: "eye patch" },
  { id: 22, picture: require("../../../assets/peeps/peep-022.png"), facing: "right", walks: true },
  { id: 23, picture: require("../../../assets/peeps/peep-023.png"), facing: "right", walks: true },
  { id: 24, picture: require("../../../assets/peeps/peep-024.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 25, picture: require("../../../assets/peeps/peep-025.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 26, picture: require("../../../assets/peeps/peep-026.png"), facing: "right", walks: true },
  { id: 27, picture: require("../../../assets/peeps/peep-027.png"), facing: "front", walks: false, why: "frowns behind dark glasses" },
  { id: 28, picture: require("../../../assets/peeps/peep-028.png"), facing: "right", walks: false, why: "sulks" },
  { id: 29, picture: require("../../../assets/peeps/peep-029.png"), facing: "front", walks: false, why: "frowns" },
  { id: 30, picture: require("../../../assets/peeps/peep-030.png"), facing: "right", walks: false, why: "staring, gritted teeth" },
  { id: 31, picture: require("../../../assets/peeps/peep-031.png"), facing: "front", walks: false, why: "wide staring eyes" },
  { id: 32, picture: require("../../../assets/peeps/peep-032.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 33, picture: require("../../../assets/peeps/peep-033.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 34, picture: require("../../../assets/peeps/peep-034.png"), facing: "right", walks: false, why: "eyes shut" },
  { id: 35, picture: require("../../../assets/peeps/peep-035.png"), facing: "right", walks: true },
  { id: 36, picture: require("../../../assets/peeps/peep-036.png"), facing: "right", walks: false, why: "frowns" },
  { id: 37, picture: require("../../../assets/peeps/peep-037.png"), facing: "right", walks: true },
  { id: 38, picture: require("../../../assets/peeps/peep-038.png"), facing: "right", walks: false, why: "eyes shut" },
  { id: 39, picture: require("../../../assets/peeps/peep-039.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 40, picture: require("../../../assets/peeps/peep-040.png"), facing: "right", walks: false, why: "eyes shut, whistling" },
  { id: 41, picture: require("../../../assets/peeps/peep-041.png"), facing: "right", walks: false, why: "frowns" },
  { id: 42, picture: require("../../../assets/peeps/peep-042.png"), facing: "right", walks: true },
  { id: 43, picture: require("../../../assets/peeps/peep-043.png"), facing: "right", walks: false, why: "the same face as 26" },
  { id: 44, picture: require("../../../assets/peeps/peep-044.png"), facing: "right", walks: true },
  { id: 45, picture: require("../../../assets/peeps/peep-045.png"), facing: "right", walks: true },
  { id: 46, picture: require("../../../assets/peeps/peep-046.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 47, picture: require("../../../assets/peeps/peep-047.png"), facing: "right", walks: false, why: "heart eyes" },
  { id: 48, picture: require("../../../assets/peeps/peep-048.png"), facing: "right", walks: true },
  { id: 49, picture: require("../../../assets/peeps/peep-049.png"), facing: "right", walks: false, why: "eyes shut, laughing" },
  { id: 50, picture: require("../../../assets/peeps/peep-050.png"), facing: "right", walks: false, why: "eyes shut" },
  { id: 51, picture: require("../../../assets/peeps/peep-051.png"), facing: "right", walks: false, why: "scowls" },
  { id: 52, picture: require("../../../assets/peeps/peep-052.png"), facing: "right", walks: false, why: "sly sideways look" },
  { id: 53, picture: require("../../../assets/peeps/peep-053.png"), facing: "right", walks: false, why: "one eye" },
  { id: 54, picture: require("../../../assets/peeps/peep-054.png"), facing: "right", walks: true },
  { id: 55, picture: require("../../../assets/peeps/peep-055.png"), facing: "right", walks: false, why: "eyes shut, laughing" },
  { id: 56, picture: require("../../../assets/peeps/peep-056.png"), facing: "right", walks: false, why: "eyes shut" },
  { id: 57, picture: require("../../../assets/peeps/peep-057.png"), facing: "front", walks: false, why: "scowls" },
  { id: 58, picture: require("../../../assets/peeps/peep-058.png"), facing: "front", walks: false, why: "three eyes" },
  { id: 59, picture: require("../../../assets/peeps/peep-059.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 60, picture: require("../../../assets/peeps/peep-060.png"), facing: "front", walks: false, why: "gritted teeth" },
  { id: 61, picture: require("../../../assets/peeps/peep-061.png"), facing: "right", walks: false, why: "eye patch" },
  { id: 62, picture: require("../../../assets/peeps/peep-062.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 63, picture: require("../../../assets/peeps/peep-063.png"), facing: "right", walks: false, why: "the same face as 35" },
  { id: 64, picture: require("../../../assets/peeps/peep-064.png"), facing: "front", walks: false, why: "wide staring eyes" },
  { id: 65, picture: require("../../../assets/peeps/peep-065.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 66, picture: require("../../../assets/peeps/peep-066.png"), facing: "front", walks: false, why: "alarmed" },
  { id: 67, picture: require("../../../assets/peeps/peep-067.png"), facing: "front", walks: false, why: "alarmed" },
  { id: 68, picture: require("../../../assets/peeps/peep-068.png"), facing: "right", walks: true },
  { id: 69, picture: require("../../../assets/peeps/peep-069.png"), facing: "right", walks: true },
  { id: 70, picture: require("../../../assets/peeps/peep-070.png"), facing: "right", walks: false, why: "worried" },
  { id: 71, picture: require("../../../assets/peeps/peep-071.png"), facing: "right", walks: true },
  { id: 72, picture: require("../../../assets/peeps/peep-072.png"), facing: "right", walks: false, why: "holds a knife" },
  { id: 73, picture: require("../../../assets/peeps/peep-073.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 74, picture: require("../../../assets/peeps/peep-074.png"), facing: "right", walks: false, why: "eyes shut" },
  { id: 75, picture: require("../../../assets/peeps/peep-075.png"), facing: "right", walks: false, why: "the same face as 35" },
  { id: 76, picture: require("../../../assets/peeps/peep-076.png"), facing: "right", walks: false, why: "the same picture as 20" },
  { id: 77, picture: require("../../../assets/peeps/peep-077.png"), facing: "right", walks: false, why: "three eyes, fangs" },
  { id: 78, picture: require("../../../assets/peeps/peep-078.png"), facing: "right", walks: true },
  { id: 79, picture: require("../../../assets/peeps/peep-079.png"), facing: "right", walks: false, why: "the same face as 23" },
  { id: 80, picture: require("../../../assets/peeps/peep-080.png"), facing: "right", walks: false, why: "the same picture as 23" },
  { id: 81, picture: require("../../../assets/peeps/peep-081.png"), facing: "right", walks: true },
  { id: 82, picture: require("../../../assets/peeps/peep-082.png"), facing: "right", walks: false, why: "eyes shut" },
  { id: 83, picture: require("../../../assets/peeps/peep-083.png"), facing: "front", walks: false, why: "gritted teeth behind dark glasses" },
  { id: 84, picture: require("../../../assets/peeps/peep-084.png"), facing: "right", walks: false, why: "one eye" },
  { id: 85, picture: require("../../../assets/peeps/peep-085.png"), facing: "front", walks: false, why: "winks, gritted teeth" },
  { id: 86, picture: require("../../../assets/peeps/peep-086.png"), facing: "front", walks: false, why: "wide staring eyes" },
  { id: 87, picture: require("../../../assets/peeps/peep-087.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 88, picture: require("../../../assets/peeps/peep-088.png"), facing: "front", walks: false, why: "eyes shut" },
  { id: 89, picture: require("../../../assets/peeps/peep-089.png"), facing: "front", walks: false, why: "three eyes, fangs" },
  { id: 90, picture: require("../../../assets/peeps/peep-090.png"), facing: "front", walks: false, why: "frowns, arms crossed" },
  { id: 91, picture: require("../../../assets/peeps/peep-091.png"), facing: "right", walks: true },
  { id: 92, picture: require("../../../assets/peeps/peep-092.png"), facing: "right", walks: false, why: "holds a knife" },
  { id: 93, picture: require("../../../assets/peeps/peep-093.png"), facing: "front", walks: false, why: "faces the viewer" },
  { id: 94, picture: require("../../../assets/peeps/peep-094.png"), facing: "right", walks: true },
  { id: 95, picture: require("../../../assets/peeps/peep-095.png"), facing: "right", walks: false, why: "eyes shut" },
  { id: 96, picture: require("../../../assets/peeps/peep-096.png"), facing: "right", walks: false, why: "eyes shut" },
  { id: 97, picture: require("../../../assets/peeps/peep-097.png"), facing: "front", walks: false, why: "three eyes, fangs" },
  { id: 98, picture: require("../../../assets/peeps/peep-098.png"), facing: "right", walks: true },
  { id: 99, picture: require("../../../assets/peeps/peep-099.png"), facing: "right", walks: false, why: "worried" },
  { id: 100, picture: require("../../../assets/peeps/peep-100.png"), facing: "right", walks: false, why: "holds a knife" },
  { id: 101, picture: require("../../../assets/peeps/peep-101.png"), facing: "right", walks: false, why: "scowls" },
  { id: 102, picture: require("../../../assets/peeps/peep-102.png"), facing: "right", walks: true },
  { id: 103, picture: require("../../../assets/peeps/peep-103.png"), facing: "front", walks: false, why: "frowns" },
  { id: 104, picture: require("../../../assets/peeps/peep-104.png"), facing: "front", walks: false, why: "heart eyes" },
  /* drawn for Streetcar in the same hand, to stand for the investment banker:
     a dark suit, white shirt and tie, side-parted hair (peep-105.svg) */
  { id: 105, picture: require("../../../assets/peeps/peep-105.png"), facing: "right", walks: false, why: "drawn for the path cards, not the street" },
];

/* the people who may walk by */
export const WALKERS = PEOPLE.filter((person) => person.walks);
