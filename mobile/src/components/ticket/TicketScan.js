import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BoardingFrame, useStill } from "../onboarding/ScanStep";
import { Button, ErrorText } from "../ui";
import { colors, type } from "../../theme";
import { TicketBack, TicketCard } from "./TicketCard";

/* ══ TicketScan ══════════════════════════════════════════
   Issuing the ticket, as the web's TicketScan (scan2-hd.html Option 2,
   the Student ID card) on its timings: four stages from 0.5 s, the card
   printing the student's own character and filling in as they tick, then
   at 6.3 s the ticket is ready and the card flips to the strongest path.
   Pastel, inside the real ALL ABOARD frame, never dark. Under Reduce
   Motion the finished ticket simply stands. */

/** Each stage's start and end, in ms from the scan's start. */
export const SCAN_STAGES = [
  [500, 2000],
  [2000, 3500],
  [3500, 5000],
  [5000, 6300],
];
/** When the ticket is ready, in ms. */
export const SCAN_DONE = 6300;
export const SCAN_LABELS = ["Reading your transcript", "Matching cohort outcomes", "Scanning alumni graph", "Printing your ticket"];

const DONE_STAGE = SCAN_STAGES.length;
const EASE = Easing.bezier(0.16, 1, 0.3, 1);
const INOUT = Easing.bezier(0.45, 0, 0.55, 1);
/* each waiting field's bar, as wide as Option 2 draws it */
const BAR_W = [168, 176, 160, 132];
const HALF_TURN_MS = 450;

/** The scan's clock: -1 before the first stage, each stage (0 to 3) at its start, then 4 once the
 *  ticket is ready. It starts once Reduce Motion is known; under it the ticket is ready at once. */
export function useScanClock(still) {
  const [stage, setStage] = useState(-1);
  useEffect(() => {
    if (still !== false) return undefined;
    const timers = [
      ...SCAN_STAGES.map(([start], i) => setTimeout(() => setStage(i), start)),
      setTimeout(() => setStage(DONE_STAGE), SCAN_DONE),
    ];
    return () => timers.forEach(clearTimeout);
  }, [still]);
  return still ? DONE_STAGE : stage;
}

/** Fades its child in once, unless `still`. */
function Appear({ still, children }) {
  const [shown] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (still) return undefined;
    const anim = Animated.timing(shown, { toValue: 1, duration: 450, easing: EASE, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [still, shown]);
  return <Animated.View style={{ opacity: shown }}>{children}</Animated.View>;
}

/** A field on the card: a bar while it waits, the bar shimmering while its stage runs, then the value. */
function Field({ index, stage, value, still }) {
  const state = stage > index ? "shown" : stage === index ? "reading" : "waiting";
  const [sweep] = useState(() => new Animated.Value(0));
  const shimmer = state === "reading" && still === false;
  useEffect(() => {
    if (!shimmer) return undefined;
    const run = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: 750, easing: Easing.linear, useNativeDriver: true }));
    run.start();
    return () => run.stop();
  }, [shimmer, sweep]);

  if (state === "shown") {
    return (
      <Appear still={still !== false}>
        <Text numberOfLines={1} style={styles.fieldText}>
          {value}
        </Text>
      </Appear>
    );
  }
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.bar, { width: BAR_W[index] }, state === "reading" && styles.barReading]}
    >
      {shimmer && (
        <Animated.View
          style={[styles.shine, { transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-70, 200] }) }] }]}
        >
          <LinearGradient colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.95)", "rgba(255,255,255,0)"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      )}
    </View>
  );
}

/** The holographic sheen that passes over the card once a stage. */
function Sheen() {
  const [pass] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(pass, { toValue: 1, delay: 50, duration: 1200, easing: INOUT, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [pass]);
  return (
    <Animated.View
      testID="ticket-sheen"
      pointerEvents="none"
      style={[
        styles.sheen,
        { transform: [{ translateX: pass.interpolate({ inputRange: [0, 1], outputRange: [-260, 520] }) }, { rotate: "18deg" }] },
      ]}
    >
      <LinearGradient
        colors={["rgba(255,255,255,0)", "#bfe8cf", "#bfddf3", "#d9ccf2", "#f7c5cc", "#f8e7a6", "rgba(255,255,255,0)"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.holo}
      />
    </Animated.View>
  );
}

/** The stage segments beside the FERPA line, each filling over its own stage. */
function Segment({ index, stage, still }) {
  const [start, end] = SCAN_STAGES[index];
  const [fill] = useState(() => new Animated.Value(0));
  const running = stage === index && still === false;
  useEffect(() => {
    if (!running) return undefined;
    fill.setValue(0);
    const anim = Animated.timing(fill, { toValue: 1, duration: end - start, easing: Easing.linear, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [running, fill, start, end]);
  const scale = stage > index ? 1 : running ? fill : 0;
  return (
    <View style={styles.segment}>
      <Animated.View style={[styles.segmentFill, { transform: [{ scaleX: scale }] }]} />
    </View>
  );
}

/**
 * The ticket step: the walk of the four stages above the slip, then in it the heading, the
 * Student ID card printing `character` beside `name`, `program` and `classOf`, with the rows
 * Transcript (`transcriptLine`, the student's own record) and Path (`path` and `percent`), and the
 * FERPA line. Once ready the card flips to the strongest path and Continue to my path calls
 * `onContinue` (`busy` while it works, `error` when it did not).
 */
export function TicketScan({ name, program, classOf, character, transcriptLine, path, percent, busy = false, error = null, onContinue }) {
  const still = useStill();
  const stage = useScanClock(still);
  const done = stage >= DONE_STAGE;
  const firstName = (name ?? "").split(" ")[0] || "there";
  const pathValue = [path, typeof percent === "number" ? `${percent}%` : null].filter(Boolean).join(" · ");
  const values = [transcriptLine, null, null, pathValue];
  const lines = SCAN_LABELS.map((text, i) => ({ text, value: i === 0 && stage > 0 && transcriptLine ? transcriptLine : null }));
  const rows = [
    { label: "Transcript", value: <Field index={0} stage={stage} value={values[0]} still={still} /> },
    { label: "Path", value: <Field index={3} stage={stage} value={values[3]} still={still} /> },
  ];
  const signals = transcriptLine ? transcriptLine.split(" · ") : [];

  /* the flip: the front turns away, then the back turns in */
  const [flipped, setFlipped] = useState(false);
  const [turn] = useState(() => new Animated.Value(0));
  const animateFlip = done && still === false;
  useEffect(() => {
    if (!animateFlip) return undefined;
    const anim = Animated.timing(turn, { toValue: 1, delay: 50, duration: HALF_TURN_MS, easing: INOUT, useNativeDriver: true });
    anim.start(({ finished }) => finished && setFlipped(true));
    return () => anim.stop();
  }, [animateFlip, turn]);
  const showBack = done && (still !== false || flipped);
  const sweeping = still === false && stage >= 0 && !done;

  return (
    <BoardingFrame step={2} complete={done} lines={lines} at={done ? DONE_STAGE : Math.max(stage, 0)} showAll>
      <Text style={type.eyebrow}>{done ? "Your ticket is ready" : "Building your ticket"}</Text>
      {done ? (
        <View style={styles.heading}>
          <Text style={styles.lead}>{`${firstName}, your strongest path is`}</Text>
          <Text accessibilityRole="header" style={styles.hero}>{`${path}.`}</Text>
        </View>
      ) : (
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.hero}>{`Hold still, ${firstName}.`}</Text>
          <Text style={styles.sub}>This takes a moment.</Text>
        </View>
      )}

      <View style={styles.cardSpot}>
        {showBack ? (
          <TurnIn still={still !== false}>
            <TicketBack path={path} percent={percent} signals={signals} name={name} program={program} />
          </TurnIn>
        ) : (
          <Animated.View
            accessibilityElementsHidden={done}
            style={{
              transform: [{ perspective: 1000 }, { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "90deg"] }) }],
            }}
          >
            <TicketCard name={name} program={program} classOf={classOf} character={character} rows={rows} printing>
              {sweeping && <Sheen key={stage} />}
            </TicketCard>
          </Animated.View>
        )}
      </View>

      <View style={styles.foot}>
        <View style={styles.ferpa}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.live.go} />
          <Text style={styles.ferpaText}>
            Streetcar reads only what you opted in to share under the FERPA School-Official Authorization. Every view is attributable.
          </Text>
        </View>
        <ErrorText>{error}</ErrorText>
        {done ? (
          <Button title="Continue to my path" onPress={onContinue} busy={busy} style={styles.continue} />
        ) : (
          <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {SCAN_STAGES.map(([start], i) => (
              <Segment key={start} index={i} stage={stage} still={still} />
            ))}
          </View>
        )}
      </View>
    </BoardingFrame>
  );
}

/** The back turning in from edge on, the second half of the flip; still, it simply stands. */
function TurnIn({ still, children }) {
  const [turn] = useState(() => new Animated.Value(still ? 0 : 1));
  useEffect(() => {
    if (still) return undefined;
    const anim = Animated.timing(turn, { toValue: 0, duration: HALF_TURN_MS, easing: EASE, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [still, turn]);
  return (
    <Animated.View
      style={{ transform: [{ perspective: 1000 }, { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-90deg"] }) }] }}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  heading: { marginTop: 8 },
  hero: { fontSize: 34, lineHeight: 36, fontWeight: "900", letterSpacing: -1.2, color: colors.ink },
  lead: { marginBottom: 6, fontSize: 19, lineHeight: 23, fontWeight: "800", letterSpacing: -0.4, color: colors.ink2 },
  sub: { marginTop: 6, fontSize: 15, color: colors.muted },
  cardSpot: { marginTop: 22 },
  fieldText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  bar: { maxWidth: "100%", height: 9, borderRadius: 99, overflow: "hidden", backgroundColor: colors.hairline },
  barReading: { backgroundColor: "#e3dff2" },
  shine: { position: "absolute", top: 0, bottom: 0, width: 60 },
  sheen: { position: "absolute", top: "-30%", height: "160%", left: 0, width: 190 },
  holo: { flex: 1, opacity: 0.42 },
  foot: { marginTop: 22, gap: 12 },
  ferpa: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  ferpaText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.muted },
  continue: { minHeight: 44 },
  segments: { flexDirection: "row", gap: 6 },
  segment: { width: 30, height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: colors.hairline },
  segmentFill: { ...StyleSheet.absoluteFillObject, borderRadius: 3, backgroundColor: colors.ink, transformOrigin: "left" },
});
