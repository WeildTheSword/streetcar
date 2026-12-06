import { useMemo, useState } from "react";
import { Animated, PanResponder, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors } from "../theme";

/* ══ PathDeck ════════════════════════════════════════════
   The student's target role and the paths next to it as a deck of
   cards, after the CardSwipe pattern: the top card follows the finger
   sideways, and flung far or fast enough it flies off and goes to the
   back, bringing up the next. The deck runs from the target role through
   the adjacent paths, nearest in match first, and round again. A screen
   reader swipes it as an adjustable control. */

/* the pastels of the welcome's line, one per card in turn */
const PASTELS = ["#BFE8CF", "#BFDDF3", "#F7C5CC", "#F8E7A6", "#D9CCF2", "#FAD2B4"];
/* how far (pt) or how fast (pt/ms) a fling must be to send the card away */
const FLING_DX = 110;
const FLING_VX = 0.6;
/* how many cards show, and how each further one sits behind the last */
const SHOWN = 3;
const BEHIND_Y = 12;
const BEHIND_SCALE = 0.05;
const CARD_H = 320;

/** The paths in the order the deck deals them: the target first, then
 *  each adjacent path by how close its match is to the target's. */
export function dealPaths({ targetRole, matchPercent, matchBasis, matchSource, adjacentPaths = [] }) {
  const near = [...adjacentPaths].sort(
    (a, b) => Math.abs(a.fitPercent - matchPercent) - Math.abs(b.fitPercent - matchPercent),
  );
  return [
    { title: targetRole, percent: matchPercent, target: true, body: matchBasis, source: matchSource },
    ...near.map((p) => ({
      title: p.title,
      percent: p.fitPercent,
      target: false,
      body: `${Math.abs(matchPercent - p.fitPercent)} points from your target role. The skills overlap, so the work you do for one counts toward the other.`,
    })),
  ];
}

/** The deck. `portal` is the student's portal, as GET /students/{id} returns it. */
export function PathDeck({ portal }) {
  const cards = useMemo(() => dealPaths(portal).map((c, i) => ({ ...c, n: i, tint: PASTELS[i % PASTELS.length] })), [portal]);
  const { width } = useWindowDimensions();
  /* the card on top, as a place in `cards` */
  const [at, setAt] = useState(0);
  const [pan] = useState(() => new Animated.ValueXY());
  const next = () => setAt((i) => (i + 1) % cards.length);

  const responder = useMemo(() => {
    const fling = (dir) => {
      Animated.timing(pan, { toValue: { x: dir * width * 1.2, y: 0 }, duration: 220, useNativeDriver: false }).start(() => {
        pan.setValue({ x: 0, y: 0 });
        setAt((i) => (i + 1) % cards.length);
      });
    };
    return PanResponder.create({
      /* sideways only, so the page still scrolls up and down */
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      /* caught mid-flight, the card that was flying goes to the back at once */
      onPanResponderGrant: () => pan.stopAnimation(),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => pan.setValue({ x: g.dx, y: g.dy * 0.15 }),
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) > FLING_DX || Math.abs(g.vx) > FLING_VX) fling(Math.sign(g.dx || g.vx));
        else Animated.spring(pan, { toValue: { x: 0, y: 0 }, bounciness: 8, useNativeDriver: false }).start();
      },
    });
  }, [pan, width, cards.length]);

  if (cards.length === 0) return null;
  /* how far the top card has gone, 0 to 1, to bring the next ones forward */
  const away = pan.x.interpolate({ inputRange: [-FLING_DX, 0, FLING_DX], outputRange: [1, 0, 1], extrapolate: "clamp" });
  const shown = Array.from({ length: Math.min(SHOWN, cards.length) }, (_, d) => cards[(at + d) % cards.length]);
  const top = cards[at];

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Career paths"
      accessibilityValue={{ text: `${top.title}, ${top.percent}% match, ${at + 1} of ${cards.length}` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) =>
        e.nativeEvent.actionName === "increment" ? next() : setAt((i) => (i - 1 + cards.length) % cards.length)
      }
      style={[styles.deck, { height: CARD_H + BEHIND_Y * (SHOWN - 1) }]}
    >
      {/* drawn back to front, the top card last */}
      {shown
        .map((card, depth) => {
          const isTop = depth === 0;
          const forward = Animated.multiply(away, isTop ? 0 : 1);
          const place = isTop
            ? {
                transform: [
                  { translateX: pan.x },
                  { translateY: pan.y },
                  { rotate: pan.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ["-12deg", "0deg", "12deg"] }) },
                ],
              }
            : {
                transform: [
                  { translateY: Animated.add(depth * BEHIND_Y, Animated.multiply(forward, -BEHIND_Y)) },
                  { scale: Animated.add(1 - depth * BEHIND_SCALE, Animated.multiply(forward, BEHIND_SCALE)) },
                ],
              };
          return (
            <Animated.View
              key={card.n}
              testID={isTop ? "path-card-top" : "path-card"}
              {...(isTop ? responder.panHandlers : {})}
              style={[styles.card, { height: CARD_H, zIndex: SHOWN - depth }, place]}
            >
              <Card card={card} count={cards.length} />
            </Animated.View>
          );
        })
        .reverse()}
    </View>
  );
}

function Card({ card, count }) {
  return (
    <>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: card.tint }]}>
          <Ionicons name={card.target ? "flag" : "git-branch"} size={26} color={colors.ink} />
        </View>
        <Text style={styles.eyebrow}>{card.target ? "Your target role" : "Next closest path"}</Text>
        <Text style={styles.count}>
          {card.n + 1} / {count}
        </Text>
      </View>
      <Text accessibilityRole="header" style={styles.title} numberOfLines={2}>
        {card.title}
      </Text>
      <View style={styles.matchRow}>
        <Text style={styles.percent}>{card.percent}%</Text>
        <Text style={styles.matchWord}>match</Text>
      </View>
      <View style={styles.bar}>
        <View style={[styles.fill, { width: `${card.percent}%`, backgroundColor: card.target ? colors.green : colors.ink }]} />
      </View>
      <Text style={styles.body} numberOfLines={3}>
        {card.body}
      </Text>
      <View style={{ flex: 1 }} />
      {card.source ? <Text style={styles.source}>{card.source}</Text> : null}
      <View style={styles.hint}>
        <Text style={styles.hintText}>Swipe for the next closest path</Text>
        <Ionicons name="arrow-forward" size={14} color={colors.muted2} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  deck: { marginBottom: 6 },
  card: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    padding: 20,
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: "#e6e6ef",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  icon: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  eyebrow: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.muted },
  count: { fontSize: 13, color: colors.muted2, fontVariant: ["tabular-nums"] },
  title: { marginTop: 16, fontSize: 26, lineHeight: 30, fontWeight: "800", letterSpacing: -0.6, color: colors.ink },
  matchRow: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 6 },
  percent: { fontSize: 40, fontWeight: "800", letterSpacing: -1, color: colors.ink, fontVariant: ["tabular-nums"] },
  matchWord: { fontSize: 15, color: colors.muted },
  bar: { height: 6, borderRadius: 3, backgroundColor: "#eeede9", overflow: "hidden", marginTop: 4 },
  fill: { height: "100%", borderRadius: 3 },
  body: { marginTop: 12, fontSize: 15, lineHeight: 21, color: colors.ink2 },
  source: { fontSize: 12, color: colors.muted2, marginBottom: 8 },
  hint: { flexDirection: "row", alignItems: "center", gap: 6 },
  hintText: { fontSize: 13, color: colors.muted2 },
});
