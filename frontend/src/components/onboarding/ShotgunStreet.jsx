/* ══ A street of shotgun houses ═══════════════════════════
   The row of New Orleans shotgun houses along the bottom of onboarding
   (SCRUM-179, the product owner's pick): gable fronts, shuttered windows, a
   door, and on some an iron balcony rail, in the app's line style (a thick
   black outline over flat pastel fills, the logo's six pastels in turn).
   Decoration only. Laid out once, the same every time. */

const PASTELS = ["#bfe8cf", "#bfddf3", "#d9ccf2", "#f7c5cc", "#fad2b4", "#f8e7a6"];
/* the street's own units: wide enough for any window, cropped at the right */
const STREET_W = 2400;
const STREET_H = 300;
const BASE = 304;
const LINE = { stroke: "#0f1011", strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" };

/* the same widths, heights and balconies on every render */
function layout() {
  let r = 7;
  const next = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const houses = [];
  for (let x = -20, i = 0; x < STREET_W; i++) {
    const w = 120 + Math.round(next() * 40);
    const h = 150 + Math.round(next() * 70);
    const roof = 46 + Math.round(next() * 16);
    const balcony = next() > 0.45;
    houses.push({ x, w, h, roof, balcony, fill: PASTELS[i % PASTELS.length] });
    x += w + 14;
  }
  return houses;
}
const HOUSES = layout();

function House({ x, w, h, roof, balcony, fill }) {
  const top = BASE - h;
  const windowY = top + 22;
  const windowH = h * 0.42;
  const balconyY = windowY + windowH + 6;
  const rails = [];
  for (let k = x + 18; k < x + w - 10; k += 14) rails.push(k);
  return (
    <g>
      <path d={`M ${x} ${BASE} V ${top} L ${x + w / 2} ${top - roof} L ${x + w} ${top} V ${BASE} Z`} fill={fill} {...LINE} />
      <path d={`M ${x - 6} ${top + 2} L ${x + w / 2} ${top - roof - 6} L ${x + w + 6} ${top + 2}`} fill="none" {...LINE} />
      <circle cx={x + w / 2} cy={top - roof / 2 + 6} r={8} fill="#fff" {...LINE} />
      {[x + 16, x + w - 46].map((wx) => (
        <g key={wx}>
          <rect x={wx} y={windowY} width={30} height={windowH} rx={3} fill="#fff" {...LINE} />
          <line x1={wx + 15} y1={windowY} x2={wx + 15} y2={windowY + windowH} {...LINE} />
        </g>
      ))}
      {balcony && (
        <g>
          <rect x={x + 6} y={balconyY} width={w - 12} height={22} fill="none" {...LINE} />
          {rails.map((k) => (
            <line key={k} x1={k} y1={balconyY + 3} x2={k} y2={balconyY + 19} stroke="#0f1011" strokeWidth={2} />
          ))}
        </g>
      )}
      <rect x={x + w / 2 - 15} y={BASE - 54} width={30} height={54} rx={2} fill="#fff" {...LINE} />
    </g>
  );
}

/** The street, filling the width of whatever holds it, `height` px tall, the houses standing on its bottom edge. */
export function ShotgunStreet({ height = 240, className = "" }) {
  return (
    <svg
      aria-hidden
      data-testid="shotgun-street"
      viewBox={`0 0 ${STREET_W} ${STREET_H}`}
      preserveAspectRatio="xMinYMax slice"
      className={`pointer-events-none w-full ${className}`}
      style={{ height }}
    >
      {HOUSES.map((house) => (
        <House key={house.x} {...house} />
      ))}
    </svg>
  );
}
