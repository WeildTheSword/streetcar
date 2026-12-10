import { faceCrop } from "./character/FaceFigure";
import { useMemo, useState } from "react";
import { Animated, Image, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors } from "../theme";
import { colons } from "../lib/prose";
import { PEOPLE } from "./crowd/people";
import { TINTS } from "./crowd/tints";
import { FIRM_LOGOS } from "./firmLogos";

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
/* the card without firms, and each firm's box with the gap above it */
const CARD_BASE_H = 168;
const FIRM_H = 52;
/* the firms' pile: how many show, and how much of each one under the top shows */
const FIRMS_SHOWN = 3;
const FIRM_EDGE = 13;
/* the pill on the top firm: a ranking, not a promise */
const ODDS = { label: "Best odds", style: { color: "#0a7a52", backgroundColor: "#E7F7EE" } };

/** The roles in the order the deck deals them: every one by its current
 *  fit, best first (the API's target role is the best fit). */
/* how many Freeman alumni a firm hired, from its subtitle ("… · 5 Freeman
   alumni"); the best sign in the data of how likely it is to take you */
const alumni = (firm) => Number(/(\d+) Freeman alumni/.exec(firm.subtitle ?? "")?.[1] ?? 0);
const why = (firm) => (alumni(firm) > 0 ? `${alumni(firm)} Freeman alumni` : "Freeman pipeline");

/** A student's firms, the likeliest to take them first. */
export const firmsByLikelihood = (firms = []) => [...firms].sort((a, b) => alumni(b) - alumni(a));

export function dealPaths({ targetRole, matchPercent, matchBasis, matchSource, adjacentPaths = [], firms = [] }) {
  return [
    {
      title: targetRole,
      percent: matchPercent,
      target: true,
      body: matchBasis,
      source: matchSource,
      firms: firmsByLikelihood(firms),
    },
    ...adjacentPaths.map((p) => ({
      title: p.title,
      percent: p.fitPercent,
      target: false,
      body: `${Math.abs(matchPercent - p.fitPercent)} points from your target role. The skills overlap, so the work you do for one counts toward the other.`,
    })),
  ].sort((a, b) => b.percent - a.percent);
}

/** The fit for `role`: its own card's in the deck, or the target's for a role the deck does not deal
 *  (as `fitFor` in frontend/src/lib/paths.js). */
export function fitFor(portal, role) {
  return dealPaths(portal).find((card) => card.title === role)?.percent ?? portal.matchPercent;
}

/** A round 44 pt button beside the deck's label, turning the deck one card. */
function Turn({ label, icon, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.turn, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name={icon} size={18} color={colors.ink} />
    </Pressable>
  );
}

/** The deck. `portal` is the student's portal, as GET /students/{id} returns it. */
export function PathDeck({ portal, goalRole }) {
  const cards = useMemo(() => dealPaths(portal).map((c, i) => ({ ...c, n: i, tint: PASTELS[i % PASTELS.length] })), [portal]);
  const { width } = useWindowDimensions();
  /* the card on top, as a place in `cards` */
  const [at, setAt] = useState(0);
  const [pan] = useState(() => new Animated.ValueXY());
  const next = () => setAt((i) => (i + 1) % cards.length);
  const back = () => setAt((i) => (i - 1 + cards.length) % cards.length);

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
  /* every card one height: tall enough for the most firms any card lists */
  const mostFirms = Math.max(0, ...cards.map((c) => c.firms?.length ?? 0));
  const CARD_H = CARD_BASE_H + (mostFirms > 0 ? 36 + FIRM_H + FIRM_EDGE * (Math.min(mostFirms, FIRMS_SHOWN) - 1) : 0);
  /* how far the top card has gone, 0 to 1, to bring the next ones forward */
  const away = pan.x.interpolate({ inputRange: [-FLING_DX, 0, FLING_DX], outputRange: [1, 0, 1], extrapolate: "clamp" });
  const shown = Array.from({ length: Math.min(SHOWN, cards.length) }, (_, d) => cards[(at + d) % cards.length]);
  const top = cards[at];

  return (
    <>
    {/* the label, with back and next to turn the deck without a swipe */}
    <View style={styles.deckHead}>
      <Text style={styles.deckLabel}>Roles by current fit</Text>
      <Turn label="Previous role" icon="chevron-back" onPress={back} />
      <Turn label="Next role" icon="chevron-forward" onPress={next} />
    </View>
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Career paths"
      accessibilityValue={{ text: `${top.title}, ${top.percent}% match, ${at + 1} of ${cards.length}` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) =>
        e.nativeEvent.actionName === "increment" ? next() : back()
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
              <Card card={card} count={cards.length} isGoal={card.title === goalRole} />
            </Animated.View>
          );
        })
        .reverse()}
    </View>
    {/* why, in one quiet line under the deck */}
    <Text testID="path-why" style={styles.why} numberOfLines={2}>
      {top.target ? colons(top.body) : `${Math.abs(cards[0].percent - top.percent)} points from your target role, with skills that carry over.`}
    </Text>
    </>
  );
}

/* who stands for each role: someone who looks the part and whose skin
   can be coloured (105 was drawn for the banker); any other role takes
   one in turn */
const ROLE_PEOPLE = {
  "Investment Banker": 105,
  "Investment Banking Analyst": 105,
  "Private Equity Analyst": 44,
  "M&A Consultant": 20,
  "Corporate Strategy": 37,
  "Hedge Fund Research": 54,
};
const ANYONE = [13, 44, 20, 37, 54];
const BADGE = 52;

/** Someone who looks the part, cut to the face, their skin the card's pastel. */
function Person({ id, tint }) {
  const face = faceCrop(id);
  const k = BADGE / face.size;
  const place = { position: "absolute", left: -face.x * k, top: -face.y * k, width: 240 * k, height: 324 * k };
  const person = PEOPLE.find((p) => p.id === id);
  return (
    <View testID="path-person" nativeID={String(id)} style={[styles.badge, { backgroundColor: tint }]}>
      <Image source={person.picture} style={place} accessibilityIgnoresInvertColors />
      {TINTS[id] && <Image source={TINTS[id].skin} style={[place, { tintColor: tint }]} accessibilityIgnoresInvertColors />}
    </View>
  );
}

const ORDINAL = ["Best", "2nd best", "3rd best", "4th best", "5th best", "6th best", "7th best"];

function Card({ card, count, isGoal }) {
  return (
    <>
      <View style={styles.head}>
        <Person id={ROLE_PEOPLE[card.title] ?? ANYONE[card.n % ANYONE.length]} tint={card.tint} />
        {/* the label, and the role's name right under it */}
        <View style={{ flex: 1 }}>
          <View style={styles.eyebrowRow}>
            <Text style={styles.eyebrow}>{card.n === 0 ? "Best current fit" : `${ORDINAL[card.n] ?? `${card.n + 1}th best`} fit`}</Text>
            {isGoal && (
              <Text testID="your-target" style={styles.goalTag}>
                Your target
              </Text>
            )}
          </View>
          <Text accessibilityRole="header" style={styles.title} numberOfLines={2}>
            {card.title}
          </Text>
        </View>
      </View>
      <View style={styles.matchRow}>
        <Text style={styles.percent}>
          {card.percent}
          <Text style={styles.sign}>%</Text>
        </Text>
        <Text style={styles.matchWord}>match</Text>
      </View>
      <View style={styles.bar}>
        <View style={[styles.fill, { width: `${card.percent}%`, backgroundColor: card.target ? colors.green : colors.ink }]} />
      </View>
      {/* the firms likeliest to take you for this role, as a neat pile: the
          likeliest on top, the next ones showing only as edges under it;
          read out in full, in order */}
      {card.firms?.length > 0 && (
        <View
          testID="path-firms"
          accessible
          accessibilityLabel={`Most likely to take you: ${card.firms
            .map((f) => `${f.name}, ${why(f)}`)
            .join("; then ")}`}
          style={styles.firms}
        >
          <Text style={styles.firmsLabel}>Most likely to take you</Text>
          <View style={{ height: FIRM_H + FIRM_EDGE * (Math.min(card.firms.length, FIRMS_SHOWN) - 1) }}>
            {card.firms.slice(0, FIRMS_SHOWN).map((f, i) => {
              const logo = FIRM_LOGOS[f.name];
              return (
                <View
                  key={f.name}
                  style={[styles.firm, { top: FIRM_EDGE * i, zIndex: FIRMS_SHOWN - i, transform: [{ scale: 1 - i * 0.05 }] }]}
                >
                  {/* under the top one, only the edge shows */}
                  {i === 0 &&
                    (logo ? (
                      <Image
                        source={logo.source}
                        accessible
                        accessibilityRole="image"
                        accessibilityLabel={f.name}
                        resizeMode="contain"
                        style={{ height: logo.height * 0.62, width: logo.height * 0.62 * logo.ratio }}
                      />
                    ) : (
                      <Text style={styles.firmName}>{f.name}</Text>
                    ))}
                  {i === 0 && <Text style={styles.firmWhy}>{why(f)}</Text>}
                  {i === 0 && <Text style={[styles.odds, ODDS.style]}>{ODDS.label}</Text>}
                </View>
              );
            })}
          </View>
        </View>
      )}
      {/* where this card is in the deck */}
      <View style={styles.dots}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={[styles.dot, i === card.n && styles.dotOn]} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  deck: {},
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
  badge: { width: BADGE, height: BADGE, borderRadius: BADGE / 2, overflow: "hidden" },
  eyebrow: { fontSize: 13, fontWeight: "600", color: colors.muted },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  goalTag: { fontSize: 11, fontWeight: "700", color: colors.ink, backgroundColor: "#F8E7A6", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, overflow: "hidden" },
  deckHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  deckLabel: { flex: 1, fontSize: 12, fontWeight: "600", letterSpacing: 1.2, color: colors.muted, textTransform: "uppercase", marginLeft: 4 },
  turn: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  title: { marginTop: 2, fontSize: 22, lineHeight: 26, fontWeight: "800", letterSpacing: -0.6, color: colors.ink },
  matchRow: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 12 },
  percent: { fontSize: 28, fontWeight: "800", letterSpacing: -0.6, color: colors.ink, fontVariant: ["tabular-nums"] },
  /* the % smaller than the number, so the number leads */
  sign: { fontSize: 17, fontWeight: "700", letterSpacing: 0 },
  matchWord: { fontSize: 15, color: colors.muted },
  bar: { height: 6, borderRadius: 3, backgroundColor: "#eeede9", overflow: "hidden", marginTop: 4 },
  fill: { height: "100%", borderRadius: 3 },
  firms: { marginTop: 14, gap: 8 },
  firmsLabel: { fontSize: 12, fontWeight: "600", color: colors.muted },
  firm: {
    position: "absolute",
    left: 0,
    right: 0,
    height: FIRM_H,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ebeae6",
    backgroundColor: colors.surface,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  odds: { marginLeft: "auto", fontSize: 11, fontWeight: "700", paddingVertical: 4, paddingHorizontal: 9, borderRadius: 99, overflow: "hidden" },
  firmName: { fontSize: 14, fontWeight: "700", color: colors.ink },
  firmWhy: { fontSize: 12, color: colors.muted },
  dots: { flexDirection: "row", gap: 6, marginTop: 14 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#dddcd7" },
  dotOn: { width: 18, backgroundColor: colors.ink },
  why: { marginTop: 10, marginBottom: 6, paddingHorizontal: 4, fontSize: 14, lineHeight: 20, color: colors.muted },
});
