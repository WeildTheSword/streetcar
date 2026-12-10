import { View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";

/* ══ Skyline ═════════════════════════════════════════════
   The ground under My Path's hero (S16): the bridge, the CBD, the Superdome,
   the Quarter and the cathedral over the river, in the app's line style, a
   fine black outline over light pastels. Ported from `Skyline` in
   frontend/src/components/student/HeroSection.jsx. Still art: nothing moves,
   so Reduce Motion needs nothing of it. Every part takes scene coordinates. */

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
    truss.push(<Line key={`v${x}`} x1={x} y1={top(x)} x2={x} y2={deck} {...stroke(FINE)} />);
    truss.push(
      <Line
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
    <G>
      <Path d={`${chord} L ${x1} ${deck} L ${x0} ${deck} Z`} fill={LIGHT.lilac} {...stroke()} />
      {truss}
      {[h1, h2].map((px) => (
        <Rect key={px} x={px - 8} y={deck + 9} width={16} height={H + 4 - deck - 9} fill={LIGHT.lilac} {...stroke()} />
      ))}
      <Rect x={x0 - 30} y={deck} width={span + 30} height={9} fill="#fff" {...stroke()} />
    </G>
  );
}

function Tower({ x, w, h, fill, cap }) {
  const top = GROUND - h;
  const windows = [];
  for (let wy = top + 12; wy < GROUND - 14; wy += 16) {
    for (let wx = x + 7; wx + 7 < x + w - 3; wx += 12) {
      windows.push(<Rect key={`${wx}-${wy}`} x={wx} y={wy} width={6} height={8} rx={1} fill="#fff" {...stroke(FINE * 0.8)} />);
    }
  }
  return (
    <G>
      <Rect x={x} y={top} width={w} height={h} fill={fill} {...stroke()} />
      {cap === "step" && (
        <>
          <Rect x={x + 10} y={top - 12} width={w - 20} height={12} fill={fill} {...stroke()} />
          <Line x1={x + w / 2} y1={top - 12} x2={x + w / 2} y2={top - 32} {...stroke()} />
        </>
      )}
      {cap === "peak" && <Path d={`M ${x} ${top} L ${x + w / 2} ${top - 28} L ${x + w} ${top} Z`} fill="#fff" {...stroke()} />}
      {cap === "slant" && <Path d={`M ${x} ${top} L ${x + w} ${top - 18} L ${x + w} ${top} Z`} fill="#fff" {...stroke()} />}
      {windows}
    </G>
  );
}

function Superdome({ x, w }) {
  const ribs = [];
  for (let k = x + 12; k < x + w - 4; k += 12) ribs.push(<Line key={k} x1={k} y1={GROUND - 34} x2={k} y2={GROUND} {...stroke(FINE * 0.8)} />);
  return (
    <G>
      <Rect x={x} y={GROUND - 34} width={w} height={34} fill={LIGHT.peach} {...stroke()} />
      {ribs}
      <Path d={`M ${x - 6} ${GROUND - 34} Q ${x + w / 2} ${GROUND - 34 - w * 0.42} ${x + w + 6} ${GROUND - 34} Z`} fill="#fff" {...stroke()} />
      <Path
        d={`M ${x + w * 0.16} ${GROUND - 34 - w * 0.07} Q ${x + w / 2} ${GROUND - 34 - w * 0.32} ${x + w * 0.84} ${GROUND - 34 - w * 0.07}`}
        fill="none"
        {...stroke(FINE)}
      />
    </G>
  );
}

function QuarterRoofs({ x0, x1 }) {
  const roofs = [];
  const heights = [34, 46, 30, 40, 52, 36];
  for (let x = x0, i = 0; x < x1; i += 1) {
    const w = 46 + (i % 3) * 8;
    const h = heights[i % heights.length];
    roofs.push(
      <G key={x}>
        <Rect x={x} y={GROUND - h} width={w} height={h} fill={ROOFS[(i + 2) % ROOFS.length]} {...stroke()} />
        <Line x1={x + 6} y1={GROUND - h + 12} x2={x + w - 6} y2={GROUND - h + 12} {...stroke(FINE)} />
      </G>,
    );
    x += w;
  }
  return <G>{roofs}</G>;
}

/* St. Louis Cathedral, its centre spire's foot at (cx, GROUND), k its size */
function Cathedral({ cx, k }) {
  const s = (n) => n * k;
  return (
    <G>
      <Rect x={cx - s(78)} y={GROUND - s(74)} width={s(156)} height={s(74)} fill={LIGHT.rose} {...stroke()} />
      {[[-78, 34, 100, 46], [44, 34, 100, 46], [-22, 44, 126, 70]].map(([tx, tw, th, sh]) => {
        const X = cx + s(tx);
        const Wd = s(tw);
        const T = GROUND - s(th);
        return (
          <G key={tx}>
            <Rect x={X} y={T} width={Wd} height={s(th)} fill={LIGHT.rose} {...stroke()} />
            <Path d={`M ${X - 3} ${T} L ${X + Wd / 2} ${T - s(sh)} L ${X + Wd + 3} ${T} Z`} fill="#fff" {...stroke()} />
            <Line x1={X + Wd / 2} y1={T - s(sh)} x2={X + Wd / 2} y2={T - s(sh) - s(13)} {...stroke()} />
            <Line x1={X + Wd / 2 - s(5)} y1={T - s(sh) - s(8)} x2={X + Wd / 2 + s(5)} y2={T - s(sh) - s(8)} {...stroke()} />
            <Path
              d={`M ${X + Wd / 2 - s(6)} ${T + s(34)} v ${-s(10)} a ${s(6)} ${s(6)} 0 0 1 ${s(12)} 0 v ${s(10)} Z`}
              fill="#fff"
              {...stroke(FINE)}
            />
          </G>
        );
      })}
      <Circle cx={cx} cy={GROUND - s(96)} r={s(9)} fill="#fff" {...stroke(FINE)} />
      <Path d={`M ${cx - s(13)} ${GROUND} v ${-s(24)} a ${s(13)} ${s(13)} 0 0 1 ${s(26)} 0 v ${s(24)}`} fill="#fff" {...stroke()} />
    </G>
  );
}

/* a live oak: a trunk and a cloud of a canopy, drawn as one outline */
function Oak({ cx, k }) {
  const s = (n) => n * k;
  const cy = GROUND - s(64);
  const blobs = [[0, -26, 36], [-36, -6, 28], [36, -6, 28], [-18, -46, 25], [20, -48, 26], [-56, 10, 18], [56, 10, 18]];
  return (
    <G>
      <Path
        d={`M ${cx - s(9)} ${GROUND} C ${cx - s(6)} ${cy + s(24)}, ${cx - s(3)} ${cy + s(4)}, ${cx} ${cy - s(6)} C ${cx + s(3)} ${cy + s(4)}, ${cx + s(6)} ${cy + s(24)}, ${cx + s(9)} ${GROUND} Z`}
        fill={LIGHT.peach}
        {...stroke()}
      />
      {blobs.map(([dx, dy, r]) => (
        <Circle key={`o${dx}${dy}`} cx={cx + s(dx)} cy={cy + s(dy)} r={s(r)} fill="none" stroke={INK} strokeWidth={LINE * 2} />
      ))}
      {blobs.map(([dx, dy, r]) => (
        <Circle key={`f${dx}${dy}`} cx={cx + s(dx)} cy={cy + s(dy)} r={s(r)} fill={LIGHT.mint} />
      ))}
    </G>
  );
}

function Riverboat({ x, water, k }) {
  const w = 3 / k;
  return (
    <G transform={`translate(${x} ${water}) scale(${k})`}>
      <Path d="M 0 -12 L 150 -12 L 140 6 L 8 6 Z" fill="#fff" {...stroke(w)} />
      <Rect x={16} y={-34} width={112} height={22} fill="#f7c5cc" {...stroke(w)} />
      <Rect x={34} y={-52} width={76} height={18} fill="#fff" {...stroke(w)} />
      <Rect x={52} y={-78} width={10} height={26} fill={INK} />
      <Rect x={86} y={-78} width={10} height={26} fill={INK} />
      <Circle cx={150} cy={-14} r={18} fill="#f8e7a6" {...stroke(w)} />
      {[0, 1, 2, 3, 4, 5].map((a) => (
        <Line
          key={a}
          x1={150}
          y1={-14}
          x2={150 + 18 * Math.cos((a * Math.PI) / 3)}
          y2={-14 + 18 * Math.sin((a * Math.PI) / 3)}
          {...stroke(2 / k)}
        />
      ))}
    </G>
  );
}

function River() {
  const waves = [];
  for (let x = 14, k = 0; x < W - 30; x += 70, k += 1) {
    const y = GROUND + 12 + (k % 2) * 14;
    if (y < H - 6) waves.push(<Path key={x} d={`M ${x} ${y} q 9 -6 18 0 t 18 0`} fill="none" {...stroke(2)} />);
  }
  return (
    <G>
      <Rect x={-10} y={GROUND} width={W + 20} height={H - GROUND} fill="#bfddf3" />
      {waves}
    </G>
  );
}

/** The skyline, `height` pt tall across the width it is given, its foot always showing. */
export function Skyline({ height = 150, style }) {
  return (
    <View
      testID="skyline"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[{ height, width: "100%" }, style]}
    >
      <Svg width="100%" height={height} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <Bridge x0={-20} x1={300} deck={86} peak={46} />
        <Superdome x={560} w={170} />
        <Tower x={330} w={46} h={96} fill={LIGHT.sky} cap="flat" />
        <Tower x={380} w={56} h={128} fill={LIGHT.butter} cap="step" />
        <Tower x={440} w={44} h={110} fill={LIGHT.mint} cap="peak" />
        <Tower x={488} w={52} h={80} fill={LIGHT.peach} cap="slant" />
        <QuarterRoofs x0={750} x1={900} />
        <River />
        <Path d={`M 330 ${GROUND} L ${W + 10} ${GROUND} L ${W + 10} ${GROUND + 12} L 316 ${GROUND + 12} Z`} fill="#fff" {...stroke()} />
        <Path d={`M 300 86 L 330 ${GROUND}`} fill="none" {...stroke()} />
        <Riverboat x={110} water={GROUND + 22} k={0.5} />
        <Oak cx={940} k={0.6} />
        <Cathedral cx={1020} k={0.58} />
        <Oak cx={1100} k={0.56} />
        <Oak cx={1165} k={0.5} />
      </Svg>
    </View>
  );
}
