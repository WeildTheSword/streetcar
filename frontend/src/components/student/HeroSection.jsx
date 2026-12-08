import { CalendarDays, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useAccountPanel } from "@/components/account/AccountPanelContext";
import { PathDeck } from "@/components/student/PathDeck";
import { PathHeader } from "@/components/student/PathHeader";
import { Button } from "@/components/ui/button";
import { PLANNING_TERM } from "@/lib/terms";

/* ── the skyline (frame 16): New Orleans in the app's line style, a fine
   black outline over light pastels. Still art: nothing moves, so reduced
   motion needs nothing of it. Every part takes scene coordinates. ── */

const INK = "#0f1011";
const LIGHT = { mint: "#e0f4e7", sky: "#dfeef9", lilac: "#ece5f9", rose: "#fbe2e5", peach: "#fde8d9", butter: "#fbf2d2" };
const ROOFS = [LIGHT.lilac, LIGHT.rose, LIGHT.peach, LIGHT.butter, LIGHT.mint, LIGHT.sky];
const W = 1200;
const H = 170;
const GROUND = 140;
const LINE = 2.4;
const FINE = 1.6;
const stroke = (width = LINE) => ({ stroke: INK, strokeWidth: width, strokeLinejoin: "round", strokeLinecap: "round" });

function Bridge({ x0, x1, deck, peak }) {
  const span = x1 - x0;
  const h1 = x0 + span * 0.27;
  const h2 = x0 + span * 0.73;
  const sg = span * 0.13;
  const top = (x) => deck - 12 - peak * Math.exp(-(((x - h1) / sg) ** 2)) - peak * Math.exp(-(((x - h2) / sg) ** 2));
  let chord = "";
  for (let x = x0; x <= x1; x += 4) chord += `${x === x0 ? "M" : "L"} ${x} ${top(x).toFixed(1)} `;
  const truss = [];
  for (let x = x0 + 16, k = 0; x <= x1 - 8; x += 16, k += 1) {
    truss.push(<line key={`v${x}`} x1={x} y1={top(x)} x2={x} y2={deck} {...stroke(FINE)} />);
    truss.push(
      <line
        key={`d${x}`}
        x1={x - 16}
        y1={k % 2 ? top(x - 16) : deck}
        x2={x}
        y2={k % 2 ? deck : top(x)}
        {...stroke(FINE)}
      />,
    );
  }
  return (
    <g>
      <path d={`${chord} L ${x1} ${deck} L ${x0} ${deck} Z`} fill={LIGHT.lilac} {...stroke()} />
      {truss}
      {[h1, h2].map((px) => (
        <rect key={px} x={px - 8} y={deck + 9} width={16} height={H + 4 - deck - 9} fill={LIGHT.lilac} {...stroke()} />
      ))}
      <rect x={x0 - 30} y={deck} width={span + 30} height={9} fill="#fff" {...stroke()} />
    </g>
  );
}

function Tower({ x, w, h, fill, cap }) {
  const top = GROUND - h;
  const windows = [];
  for (let wy = top + 12; wy < GROUND - 14; wy += 16) {
    for (let wx = x + 7; wx + 7 < x + w - 3; wx += 12) {
      windows.push(<rect key={`${wx}-${wy}`} x={wx} y={wy} width={6} height={8} rx={1} fill="#fff" {...stroke(FINE * 0.8)} />);
    }
  }
  return (
    <g>
      <rect x={x} y={top} width={w} height={h} fill={fill} {...stroke()} />
      {cap === "step" && (
        <>
          <rect x={x + 10} y={top - 12} width={w - 20} height={12} fill={fill} {...stroke()} />
          <line x1={x + w / 2} y1={top - 12} x2={x + w / 2} y2={top - 32} {...stroke()} />
        </>
      )}
      {cap === "peak" && <path d={`M ${x} ${top} L ${x + w / 2} ${top - 28} L ${x + w} ${top} Z`} fill="#fff" {...stroke()} />}
      {cap === "slant" && <path d={`M ${x} ${top} L ${x + w} ${top - 18} L ${x + w} ${top} Z`} fill="#fff" {...stroke()} />}
      {windows}
    </g>
  );
}

function Superdome({ x, w }) {
  const ribs = [];
  for (let k = x + 12; k < x + w - 4; k += 12) ribs.push(<line key={k} x1={k} y1={GROUND - 34} x2={k} y2={GROUND} {...stroke(FINE * 0.8)} />);
  return (
    <g>
      <rect x={x} y={GROUND - 34} width={w} height={34} fill={LIGHT.peach} {...stroke()} />
      {ribs}
      <path d={`M ${x - 6} ${GROUND - 34} Q ${x + w / 2} ${GROUND - 34 - w * 0.42} ${x + w + 6} ${GROUND - 34} Z`} fill="#fff" {...stroke()} />
      <path
        d={`M ${x + w * 0.16} ${GROUND - 34 - w * 0.07} Q ${x + w / 2} ${GROUND - 34 - w * 0.32} ${x + w * 0.84} ${GROUND - 34 - w * 0.07}`}
        fill="none"
        {...stroke(FINE)}
      />
    </g>
  );
}

function QuarterRoofs({ x0, x1 }) {
  const roofs = [];
  const heights = [34, 46, 30, 40, 52, 36];
  for (let x = x0, i = 0; x < x1; i += 1) {
    const w = 46 + (i % 3) * 8;
    const h = heights[i % heights.length];
    roofs.push(
      <g key={x}>
        <rect x={x} y={GROUND - h} width={w} height={h} fill={ROOFS[(i + 2) % ROOFS.length]} {...stroke()} />
        <line x1={x + 6} y1={GROUND - h + 12} x2={x + w - 6} y2={GROUND - h + 12} {...stroke(FINE)} />
      </g>,
    );
    x += w;
  }
  return <g>{roofs}</g>;
}

/* St. Louis Cathedral, its centre spire's foot at (cx, GROUND), k its size */
function Cathedral({ cx, k }) {
  const s = (n) => n * k;
  return (
    <g>
      <rect x={cx - s(78)} y={GROUND - s(74)} width={s(156)} height={s(74)} fill={LIGHT.rose} {...stroke()} />
      {[[-78, 34, 100, 46], [44, 34, 100, 46], [-22, 44, 126, 70]].map(([tx, tw, th, sh]) => {
        const X = cx + s(tx);
        const Wd = s(tw);
        const T = GROUND - s(th);
        return (
          <g key={tx}>
            <rect x={X} y={T} width={Wd} height={s(th)} fill={LIGHT.rose} {...stroke()} />
            <path d={`M ${X - 3} ${T} L ${X + Wd / 2} ${T - s(sh)} L ${X + Wd + 3} ${T} Z`} fill="#fff" {...stroke()} />
            <line x1={X + Wd / 2} y1={T - s(sh)} x2={X + Wd / 2} y2={T - s(sh) - s(13)} {...stroke()} />
            <line x1={X + Wd / 2 - s(5)} y1={T - s(sh) - s(8)} x2={X + Wd / 2 + s(5)} y2={T - s(sh) - s(8)} {...stroke()} />
            <path
              d={`M ${X + Wd / 2 - s(6)} ${T + s(34)} v ${-s(10)} a ${s(6)} ${s(6)} 0 0 1 ${s(12)} 0 v ${s(10)} Z`}
              fill="#fff"
              {...stroke(FINE)}
            />
          </g>
        );
      })}
      <circle cx={cx} cy={GROUND - s(96)} r={s(9)} fill="#fff" {...stroke(FINE)} />
      <path d={`M ${cx - s(13)} ${GROUND} v ${-s(24)} a ${s(13)} ${s(13)} 0 0 1 ${s(26)} 0 v ${s(24)}`} fill="#fff" {...stroke()} />
    </g>
  );
}

/* a live oak: a trunk and a cloud of a canopy, drawn as one outline */
function Oak({ cx, k }) {
  const s = (n) => n * k;
  const cy = GROUND - s(64);
  const blobs = [[0, -26, 36], [-36, -6, 28], [36, -6, 28], [-18, -46, 25], [20, -48, 26], [-56, 10, 18], [56, 10, 18]];
  return (
    <g>
      <path
        d={`M ${cx - s(9)} ${GROUND} C ${cx - s(6)} ${cy + s(24)}, ${cx - s(3)} ${cy + s(4)}, ${cx} ${cy - s(6)} C ${cx + s(3)} ${cy + s(4)}, ${cx + s(6)} ${cy + s(24)}, ${cx + s(9)} ${GROUND} Z`}
        fill={LIGHT.peach}
        {...stroke()}
      />
      {blobs.map(([dx, dy, r]) => (
        <circle key={`o${dx}${dy}`} cx={cx + s(dx)} cy={cy + s(dy)} r={s(r)} fill="none" stroke={INK} strokeWidth={LINE * 2} />
      ))}
      {blobs.map(([dx, dy, r]) => (
        <circle key={`f${dx}${dy}`} cx={cx + s(dx)} cy={cy + s(dy)} r={s(r)} fill={LIGHT.mint} />
      ))}
    </g>
  );
}

function Riverboat({ x, water, k }) {
  const w = 3 / k;
  return (
    <g transform={`translate(${x} ${water}) scale(${k})`}>
      <path d="M 0 -12 L 150 -12 L 140 6 L 8 6 Z" fill="#fff" {...stroke(w)} />
      <rect x={16} y={-34} width={112} height={22} fill="#f7c5cc" {...stroke(w)} />
      <rect x={34} y={-52} width={76} height={18} fill="#fff" {...stroke(w)} />
      <rect x={52} y={-78} width={10} height={26} fill={INK} />
      <rect x={86} y={-78} width={10} height={26} fill={INK} />
      <circle cx={150} cy={-14} r={18} fill="#f8e7a6" {...stroke(w)} />
      {[0, 1, 2, 3, 4, 5].map((a) => (
        <line
          key={a}
          x1={150}
          y1={-14}
          x2={150 + 18 * Math.cos((a * Math.PI) / 3)}
          y2={-14 + 18 * Math.sin((a * Math.PI) / 3)}
          {...stroke(2 / k)}
        />
      ))}
    </g>
  );
}

function River() {
  const waves = [];
  for (let x = 14, k = 0; x < W - 30; x += 70, k += 1) {
    const y = GROUND + 12 + (k % 2) * 14;
    if (y < H - 6) waves.push(<path key={x} d={`M ${x} ${y} q 9 -6 18 0 t 18 0`} fill="none" {...stroke(2)} />);
  }
  return (
    <g>
      <rect x={-10} y={GROUND} width={W + 20} height={H - GROUND} fill="#bfddf3" />
      {waves}
    </g>
  );
}

/** The hero's ground: the bridge, the CBD, the Superdome, the Quarter and the cathedral over the river. */
function Skyline() {
  return (
    <svg
      data-testid="skyline"
      aria-hidden="true"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      className="block h-[150px] w-full sm:h-[170px]"
    >
      <Bridge x0={-20} x1={300} deck={86} peak={46} />
      <Superdome x={560} w={170} />
      <Tower x={330} w={46} h={96} fill={LIGHT.sky} cap="flat" />
      <Tower x={380} w={56} h={128} fill={LIGHT.butter} cap="step" />
      <Tower x={440} w={44} h={110} fill={LIGHT.mint} cap="peak" />
      <Tower x={488} w={52} h={80} fill={LIGHT.peach} cap="slant" />
      <QuarterRoofs x0={750} x1={900} />
      <River />
      <path d={`M 330 ${GROUND} L ${W + 10} ${GROUND} L ${W + 10} ${GROUND + 12} L 316 ${GROUND + 12} Z`} fill="#fff" {...stroke()} />
      <path d={`M 300 86 L 330 ${GROUND}`} fill="none" {...stroke()} />
      <Riverboat x={110} water={GROUND + 22} k={0.5} />
      <Oak cx={940} k={0.6} />
      <Cathedral cx={1020} k={0.58} />
      <Oak cx={1100} k={0.56} />
      <Oak cx={1165} k={0.5} />
    </svg>
  );
}

/** A cloud of four puffs, outlined as one. */
function Cloud({ x, y, k }) {
  const puffs = [[0, 0, 22], [24, -8, 26], [50, 0, 20], [24, 8, 18]];
  return (
    <g>
      {puffs.map(([dx, dy, r]) => (
        <circle key={`o${dx}${dy}`} cx={x + dx * k} cy={y + dy * k} r={r * k} fill="none" stroke={INK} strokeWidth={4} />
      ))}
      {puffs.map(([dx, dy, r]) => (
        <circle key={`f${dx}${dy}`} cx={x + dx * k} cy={y + dy * k} r={r * k} fill="#fff" />
      ))}
    </g>
  );
}

/** The sun behind the deck, with a cloud on it and one drifting below. */
function SunAndClouds() {
  return (
    <svg aria-hidden="true" viewBox="0 0 220 300" className="pointer-events-none absolute top-[40px] -left-[150px] hidden w-[220px] lg:block">
      <circle cx={150} cy={90} r={78} fill="#f8e7a6" {...stroke(3)} />
      <Cloud x={80} y={160} k={0.9} />
      <Cloud x={20} y={270} k={1.05} />
    </svg>
  );
}

const ACTION = "h-11 rounded-[10px] px-4 text-[15.5px] font-semibold";

/**
 * The top of My Path (frame 16): the greeting and the fit line, the goal with
 * Change, Plan for the next planning term, Find alumni and Why, the roles
 * deck on the right and the skyline under it all. `percent` and `role` are
 * the fit for the student's goal; `onChangeGoal` opens the page's goal dialog.
 */
export function HeroSection({ firstName, percent, role, company, portal, onChangeGoal, now }) {
  const panel = useAccountPanel();
  return (
    <section aria-label="Your path" className="relative">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,450px)]">
        <div className="min-w-0 pt-2">
          <PathHeader firstName={firstName} percent={percent} role={role} now={now} />

          <p data-testid="goal-line" className="mt-5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[15.5px]">
            <span className="text-muted-ink">Goal</span>
            <span className="font-semibold text-ink">{company ? `${role} at ${company}` : role}</span>
            <button
              type="button"
              onClick={onChangeGoal}
              className="text-[14px] font-semibold text-burgundy hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              Change
            </button>
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <Button asChild className={`${ACTION} hover:bg-ink-2`}>
              <Link to={`/student/courses?term=${PLANNING_TERM.code}&tab=catalogue`}>
                <CalendarDays className="size-4" aria-hidden="true" />
                {`Plan ${PLANNING_TERM.name}`}
              </Link>
            </Button>
            <Button asChild variant="outline" className={`${ACTION} bg-surface`}>
              <Link to="/messages/alumni">
                <Users className="size-4" aria-hidden="true" />
                Find alumni
              </Link>
            </Button>
            <button
              type="button"
              onClick={() => panel.open("record")}
              className="px-2 text-[15.5px] font-semibold text-burgundy hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {`Why ${percent}%`}
            </button>
          </div>
        </div>

        <div className="relative min-w-0">
          <SunAndClouds />
          <div className="relative">
            <PathDeck portal={portal} goalRole={role} />
          </div>
        </div>
      </div>

      <div className="mt-8">
        <Skyline />
      </div>
    </section>
  );
}
