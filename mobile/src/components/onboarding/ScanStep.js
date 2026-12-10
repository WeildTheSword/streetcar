import { useEffect, useState } from "react";
import { AccessibilityInfo, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";
import { FrozenFrame } from "../crowd/FrozenFrame";
import { PastelBackground } from "../PastelBackground";
import { colors } from "../../theme";

/* ══ The ALL ABOARD frame ════════════════════════════════
   Every onboarding step and the ticket scan stand in this one frame (the
   storyboard's Option B, frames 12 to 14): on the pastel ground, the
   streetcar with its six beside ALL ABOARD., the walk line(s) saying what
   to do, then the transfer slip: the step strip across its top (1 Profile,
   2 Transcript, 3 Ticket, the finished ones checked), the perforation, and
   the step itself under TRANSFER, at the full width. A street of shotgun
   houses runs along the foot. Pastel always, never dark; under Reduce
   Motion nothing in it moves. ScanStep is one line of the walk. */

/** Whether Reduce Motion is on: null until the system has said. */
export function useStill() {
  const [still, setStill] = useState(null);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
    };
  }, []);
  return still;
}

/* the slip's three steps, each in its pastel while it is the current one; a finished one is green */
export const STEPS = [
  ["Profile", "#bfe8cf"],
  ["Transcript", "#f7c5cc"],
  ["Ticket", "#bfddf3"],
];
const DONE_TINT = STEPS[0][1];
const CURRENT_LINE = "#f9d9de";

/**
 * One line of the walk: its number (`n`), `text`, and `value` on the right once it has one.
 * `state` is "done" (checked), "current" (standing out) or "waiting".
 */
export function ScanStep({ n, text, value = null, state, testID }) {
  const done = state === "done";
  const current = state === "current";
  const label = done ? `${text}, done${value ? `. ${value}` : ""}` : current ? `${text}, now` : `${text}, next`;
  return (
    <View testID={testID} accessible accessibilityLabel={label} style={[styles.line, current && styles.lineCurrent]}>
      <View style={[styles.mark, done && styles.markDone, current && styles.markCurrent]}>
        {done ? (
          <Ionicons name="checkmark" size={15} color={colors.live.go} />
        ) : (
          <Text style={[styles.markText, current && { color: "#fff" }]}>{n}</Text>
        )}
      </View>
      <Text style={[styles.lineText, current && styles.lineTextCurrent, state === "waiting" && styles.lineTextWaiting]}>
        {text}
      </Text>
      {value ? (
        <Text numberOfLines={1} style={styles.lineValue}>
          {value}
        </Text>
      ) : null}
    </View>
  );
}

/** The strip across the top of the slip: the steps before `step` checked, `step` (from 0) current
 *  unless `complete`, which checks it too. */
export function StepStrip({ step, complete = false }) {
  return (
    <View accessibilityLabel="Steps" style={styles.strip}>
      {STEPS.map(([name, tint], i) => {
        const done = i < step || (complete && i === step);
        const current = i === step && !complete;
        return (
          <View
            key={name}
            testID={`step-${i + 1}`}
            accessible
            accessibilityLabel={`Step ${i + 1}: ${name}`}
            accessibilityState={{ selected: current, checked: done }}
            style={[
              styles.tab,
              i < STEPS.length - 1 && styles.tabRule,
              { backgroundColor: done ? DONE_TINT : current ? tint : "#fff" },
            ]}
          >
            {done ? (
              <Ionicons testID={`step-${i + 1}-check`} name="checkmark" size={18} color={colors.ink} />
            ) : (
              <Text style={[styles.tabNumber, !current && styles.tabMuted]}>{i + 1}</Text>
            )}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.tabName, !done && !current && styles.tabMuted]}>
              {name}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/* the tear-off line under the strip */
function Perforation() {
  return (
    <Svg width="100%" height={3} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Line x1="0" y1="1.5" x2="100%" y2="1.5" stroke={colors.ink} strokeWidth={3} strokeDasharray="9 5" />
    </Svg>
  );
}

/* ── the street, as the web's ShotgunStreet, in its own units, cropped at the right ── */
const PASTELS = ["#bfe8cf", "#bfddf3", "#d9ccf2", "#f7c5cc", "#fad2b4", "#f8e7a6"];
const STREET_W = 1400;
const STREET_H = 300;
const BASE = 262;
const RAILS = [278, 290];
const INK = { stroke: colors.ink, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" };

/* the same widths, heights and balconies on every render */
const HOUSES = (() => {
  let r = 7;
  const next = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const houses = [];
  for (let x = -20, i = 0; x < STREET_W; i++) {
    const w = 120 + Math.round(next() * 40);
    const h = 120 + Math.round(next() * 60);
    const roof = 40 + Math.round(next() * 14);
    const balcony = next() > 0.45;
    houses.push({ x, w, h, roof, balcony, fill: PASTELS[i % PASTELS.length] });
    x += w + 14;
  }
  return houses;
})();
const TIES = Array.from({ length: Math.ceil(STREET_W / 34) }, (_, i) => 10 + i * 34);

function House({ x, w, h, roof, balcony, fill }) {
  const top = BASE - h;
  const windowY = top + 22;
  const windowH = h * 0.42;
  const balconyY = windowY + windowH + 6;
  const rails = [];
  for (let k = x + 18; k < x + w - 10; k += 14) rails.push(k);
  return (
    <G>
      <Path d={`M ${x} ${BASE} V ${top} L ${x + w / 2} ${top - roof} L ${x + w} ${top} V ${BASE} Z`} fill={fill} {...INK} />
      <Path d={`M ${x - 6} ${top + 2} L ${x + w / 2} ${top - roof - 6} L ${x + w + 6} ${top + 2}`} fill="none" {...INK} />
      <Circle cx={x + w / 2} cy={top - roof / 2 + 6} r={8} fill="#fff" {...INK} />
      {[x + 16, x + w - 46].map((wx) => (
        <G key={wx}>
          <Rect x={wx} y={windowY} width={30} height={windowH} rx={3} fill="#fff" {...INK} />
          <Line x1={wx + 15} y1={windowY} x2={wx + 15} y2={windowY + windowH} {...INK} />
        </G>
      ))}
      {balcony && (
        <G>
          <Rect x={x + 6} y={balconyY} width={w - 12} height={22} fill="none" {...INK} />
          {rails.map((k) => (
            <Line key={k} x1={k} y1={balconyY + 3} x2={k} y2={balconyY + 19} stroke={colors.ink} strokeWidth={2} />
          ))}
        </G>
      )}
      <Rect x={x + w / 2 - 15} y={BASE - 54} width={30} height={54} rx={2} fill="#fff" {...INK} />
    </G>
  );
}

function Street() {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.street}>
      <Svg testID="shotgun-street" width="100%" height="100%" viewBox={`0 0 ${STREET_W} ${STREET_H}`} preserveAspectRatio="xMinYMax slice">
        {HOUSES.map((house) => (
          <House key={house.x} {...house} />
        ))}
        <Rect x={-10} y={BASE} width={STREET_W + 20} height={STREET_H - BASE + 10} fill="#fff" />
        <Line x1={-10} y1={BASE} x2={STREET_W + 10} y2={BASE} {...INK} />
        {TIES.map((x) => (
          <Line key={x} x1={x} y1={RAILS[0] - 5} x2={x - 8} y2={RAILS[1] + 6} stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" />
        ))}
        {RAILS.map((y) => (
          <Line key={y} x1={-10} y1={y} x2={STREET_W + 10} y2={y} {...INK} />
        ))}
      </Svg>
    </View>
  );
}

/**
 * The frame around an onboarding step. `step` (from 0) is the slip's current step and `complete`
 * checks it off too. `lines` are the walk's lines, each its text or `{ text, value }`, `at` the one
 * standing out: only that line shows, unless `showAll` (the scan's four stages). `footer` stays
 * pinned above the home indicator while the slip scrolls.
 */
export function BoardingFrame({ step, complete = false, lines = [], at = 0, showAll = false, footer = null, children }) {
  const walk = lines.map((line) => (typeof line === "string" ? { text: line, value: null } : line));
  const shown = walk
    .map((line, i) => ({ ...line, n: i + 1, state: i < at ? "done" : i === at ? "current" : "waiting" }))
    .filter((line) => showAll || line.n === at + 1);
  return (
    <View style={styles.page}>
      <PastelBackground />
      <SafeAreaView style={styles.page} edges={["top", "left", "right", "bottom"]}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Street />
          <View style={styles.head}>
            <FrozenFrame height={62} />
            <View accessible accessibilityLabel="All aboard." style={styles.headWords}>
              <Text style={styles.allAboard}>ALL</Text>
              <Text style={styles.allAboard}>ABOARD.</Text>
            </View>
          </View>
          <View style={styles.walk}>
            {shown.map((line) => (
              <ScanStep key={line.text} testID={`walk-${line.n}`} n={line.n} text={line.text} value={line.value} state={line.state} />
            ))}
          </View>
          <View testID="transfer-slip" style={styles.slip}>
            <StepStrip step={step} complete={complete} />
            <Perforation />
            <View style={styles.body}>
              <Text style={styles.transfer}>Transfer</Text>
              <View style={styles.rule} />
              {children}
            </View>
          </View>
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </SafeAreaView>
    </View>
  );
}

const MARK = 26;

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 96 },
  street: { position: "absolute", left: 0, right: 0, bottom: 0, height: 150 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  headWords: { flexShrink: 1 },
  allAboard: { fontSize: 40, lineHeight: 38, fontWeight: "900", letterSpacing: -1.8, color: colors.ink },
  walk: { marginTop: 10, gap: 6 },
  line: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14 },
  lineCurrent: { borderWidth: 2, borderColor: colors.ink, backgroundColor: CURRENT_LINE },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    borderWidth: 2,
    borderColor: colors.muted2,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  markDone: { borderColor: colors.live.go },
  markCurrent: { borderColor: colors.ink, backgroundColor: colors.ink },
  markText: { fontSize: 13, fontWeight: "700", color: colors.muted },
  lineText: { flex: 1, fontSize: 16, lineHeight: 21, color: colors.ink2 },
  lineTextCurrent: { fontWeight: "700", color: colors.ink },
  lineTextWaiting: { color: colors.muted },
  lineValue: { flexShrink: 0, maxWidth: "45%", fontSize: 13, color: colors.muted },
  slip: {
    marginTop: 12,
    borderWidth: 2.5,
    borderColor: colors.ink,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  strip: { flexDirection: "row" },
  tab: { flex: 1, minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 4 },
  tabRule: { borderRightWidth: 2.5, borderRightColor: colors.ink },
  tabNumber: { fontSize: 22, fontWeight: "900", color: colors.ink },
  tabName: { flexShrink: 1, fontSize: 10.5, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase", color: colors.ink },
  tabMuted: { color: colors.muted },
  body: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 22 },
  transfer: { fontSize: 11, fontWeight: "800", letterSpacing: 2, textTransform: "uppercase", color: colors.muted },
  rule: { height: 2.5, marginTop: 10, marginBottom: 18, backgroundColor: colors.ink },
  footer: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
});
