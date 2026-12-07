import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { CharacterFigure } from "./character/CharacterFigure";
import { PICTURE_H, PICTURE_W } from "./crowd/people";
import { colors } from "../theme";

/* ══ Huddle ════════════════════════════════════════════════
   A voice room with two people in it. Join and your orb pops in
   beside theirs, the others shuffle up to make room, and a sound
   wave plays in the middle of whoever is talking; leave and the room closes up
   again.

   The phone's port of Bencho's Huddle (MIT, bencho.dev/licence), the
   website's components/Huddle.jsx, for SCRUM-163. framer-motion,
   phosphor and the web avatar library do not run here, so the pop is an
   Animated spring at the source's numbers, the icons are Ionicons, and
   each orb is the person's character (CharacterFigure), or their
   initials on the source's peach. There is no audio: "talking" is
   whoever has joined, in turn, and Mute only keeps the wave off you.
   Under Reduce Motion nobody pops and the wave holds still.

   ── THE ROOM MAKES ROOM ───────────────────────────────────
   Who is talking only shows while you are in the room; before that
   nobody is marked as talking and nothing runs. */

/* the source's spring for an orb arriving or leaving */
const POP = { stiffness: 500, damping: 18, mass: 1 };
/* how long an orb takes to go, ms, as the source's exit */
const EXIT_MS = 160;
/* the wave moves to someone else this often, ms */
const TURN_MS = 1700;
/* one beat of the wave, there and back, ms: the source's 1300 each way */
const BEAT_MS = 2600;
const ORB = 52;

/* the source's colours, worked out from its color-mix of ink on the card */
const MUTE = "#828283"; /* ink 52% */
const FAINT = "#b2b2b2"; /* ink 32% */
const W6 = "#f1f1f1"; /* ink 6% */
/* leaving is the one place colour means something */
const LEAVE = "#e5484d";
/* family(22)'s first stop, the peach you join as in the source */
const PEACH = "#f48e52";

/** The next person the wave lands on, as the source picks: one or two along, never on you while muted. */
export function nextTalker(t, count, me, muted) {
  if (count === 0) return -1;
  let n = (t + 1 + Math.floor(Math.random() * 2)) % count;
  if (muted && n === me) n = count > 1 ? 0 : -1;
  return n;
}

function useStill() {
  const [still, setStill] = useState(true);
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

/* a small sound wave in the middle of whoever is talking: four white bars,
   mirrored, the inner pair taller and half a beat behind the outer */
function Wave({ still }) {
  const [phase] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(
      Animated.timing(phase, { toValue: 1, duration: BEAT_MS, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [still, phase]);
  const outer = phase.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.62, 1, 0.62] });
  const inner = phase.interpolate({ inputRange: [0, 0.25, 0.75, 1], outputRange: [0.81, 1, 0.62, 0.81] });
  return (
    <View testID="huddle-wave" style={styles.wave} pointerEvents="none">
      {[outer, inner, inner, outer].map((scaleY, i) => (
        <Animated.View
          key={i}
          style={[styles.bar, i === 1 || i === 2 ? styles.barTall : null, still ? null : { transform: [{ scaleY }] }]}
        />
      ))}
    </View>
  );
}

function Face({ person }) {
  const c = person.character;
  if (c && typeof c.peepId === "number") {
    return (
      <CharacterFigure
        peepId={c.peepId}
        skin={c.skin ?? null}
        clothes={c.clothes ?? null}
        size={(ORB * PICTURE_H) / PICTURE_W}
        style={styles.figure}
        testID={`huddle-character-${person.id}`}
      />
    );
  }
  return (
    <View style={[StyleSheet.absoluteFill, styles.initialsOrb]}>
      <Text style={styles.initials}>{person.initials}</Text>
    </View>
  );
}

/* one orb and its name, popping in on arrival and out on leaving */
function Person({ person, label, talking, muted, live, leaving, still, onGone }) {
  const [pop] = useState(() => new Animated.Value(still ? 1 : 0.4));
  useEffect(() => {
    if (still) {
      pop.setValue(1);
      if (leaving) onGone(person.id);
      return undefined;
    }
    const anim = leaving
      ? Animated.timing(pop, { toValue: 0.4, duration: EXIT_MS, useNativeDriver: true })
      : Animated.spring(pop, { toValue: 1, ...POP, useNativeDriver: true });
    anim.start(({ finished }) => finished && leaving && onGone(person.id));
    return () => anim.stop();
  }, [leaving, still, pop, onGone, person.id]);
  const opacity = pop.interpolate({ inputRange: [0.4, 1], outputRange: [0, 1], extrapolate: "clamp" });
  return (
    <Animated.View
      testID="huddle-person"
      style={[styles.person, { opacity, transform: [{ scale: pop }] }]}
    >
      <View style={[styles.orb, muted ? styles.orbMuted : null]}>
        <Face person={person} />
        {live && talking ? <Wave still={still} /> : null}
      </View>
      <Text style={[styles.name, live && talking ? styles.nameTalking : null]} numberOfLines={1}>
        {label}
      </Text>
    </Animated.View>
  );
}

/** The huddle card: `huddle` is GET /me/huddle's answer, `onToggle` joins or leaves. */
export function Huddle({ huddle, onToggle }) {
  const still = useStill();
  const [talking, setTalking] = useState(0);
  const [muted, setMuted] = useState(false);

  const joined = huddle.you.joined;
  /* the other person first, if they are in; you last, once you are */
  const people = [huddle.with, huddle.you].filter((p) => p.joined);
  const me = joined ? people.length - 1 : -1;
  const roster = people.map((p) => p.id).join(",");

  /* those who just left stay a moment, shrinking away, where they stood */
  const [room, setRoom] = useState({ roster, people, leaving: [] });
  if (room.roster !== roster) {
    const gone = room.people
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => !people.some((q) => q.id === p.id));
    setRoom({ roster, people, leaving: still ? [] : [...room.leaving.filter((l) => !people.some((q) => q.id === l.p.id)), ...gone] });
  }
  const [forget] = useState(() => (id) =>
    setRoom((r) => ({ ...r, leaving: r.leaving.filter((l) => l.p.id !== id) })));

  /* while you are muted the wave never lands on you */
  useEffect(() => {
    if (!joined) return undefined;
    const count = people.length;
    const id = setInterval(() => setTalking((t) => nextTalker(t, count, me, muted)), TURN_MS);
    return () => clearInterval(id);
  }, [joined, people.length, me, muted]);
  const speaking = muted && talking === me ? (me > 0 ? 0 : -1) : talking;

  const shown = people.map((p, i) => ({ p, i, leaving: false }));
  room.leaving.forEach((l) => shown.splice(Math.min(l.i, shown.length), 0, { p: l.p, i: -1, leaving: true }));

  const toggle = () => {
    if (joined) setMuted(false);
    setTalking(0);
    onToggle();
  };

  return (
    <View style={styles.card} accessibilityLabel="Huddle" testID="huddle">
      <Text style={styles.title} accessibilityRole="header">
        Huddle
      </Text>
      <Text style={styles.with}>Your session with {huddle.with.name}</Text>
      <View style={styles.room}>
        {shown.map(({ p, i, leaving }) => (
          <Person
            key={p.id}
            person={p}
            label={p.id === huddle.you.id ? "You" : p.name}
            talking={!leaving && i === speaking}
            muted={!leaving && i === me && muted}
            live={joined}
            leaving={leaving}
            still={still}
            onGone={forget}
          />
        ))}
        {shown.length === 0 ? <Text style={styles.empty}>Nobody has joined yet</Text> : null}
      </View>
      {/* once you are in, a round mute key and a round more key sit beside Leave */}
      <View style={styles.keys}>
        {joined ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={muted ? "Unmute" : "Mute"}
            accessibilityState={{ selected: muted }}
            onPress={() => setMuted(!muted)}
            style={({ pressed }) => [styles.go, styles.round, muted ? styles.roundOn : null, pressed && styles.pressed]}
          >
            <Ionicons name={muted ? "mic-off" : "mic"} size={18} color={muted ? colors.surface : colors.ink} />
          </Pressable>
        ) : null}
        {joined ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More options"
            onPress={() => {}}
            style={({ pressed }) => [styles.go, styles.round, pressed && styles.pressed]}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.ink} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={joined ? "Leave" : "Join huddle"}
          onPress={toggle}
          style={({ pressed }) => [styles.go, styles.wide, joined ? styles.leave : null, pressed && styles.pressed]}
        >
          <Text style={[styles.goText, joined ? styles.leaveText : null]}>{joined ? "Leave" : "Join huddle"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: "center",
    width: 300,
    maxWidth: "100%",
    padding: 16,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  title: { fontSize: 16, lineHeight: 22, fontWeight: "500", letterSpacing: -0.16, color: colors.ink },
  with: { marginTop: 2, fontSize: 13, lineHeight: 18, color: MUTE },
  room: { flexDirection: "row", justifyContent: "center", gap: 16, marginTop: 16, minHeight: 76 },
  person: { alignItems: "center", gap: 8 },
  orb: { width: ORB, height: ORB, borderRadius: ORB / 2, overflow: "hidden", backgroundColor: W6 },
  /* your orb dims while you are muted */
  orbMuted: { opacity: 0.45 },
  /* the drawing full width, head and shoulders showing */
  figure: { position: "absolute", left: 0, top: 3 },
  initialsOrb: { alignItems: "center", justifyContent: "center", backgroundColor: PEACH },
  initials: { fontSize: 16, fontWeight: "600", color: colors.ink },
  /* over a face the white bars need a soft dark wash behind them */
  wave: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2.5,
    borderRadius: ORB / 2,
    backgroundColor: "rgba(0, 0, 0, 0.32)",
  },
  bar: { width: 2.5, height: 7, borderRadius: 999, backgroundColor: "#fff" },
  barTall: { height: 12 },
  name: { fontSize: 12, lineHeight: 16, color: MUTE, maxWidth: 110 },
  nameTalking: { color: colors.ink, fontWeight: "500" },
  empty: { alignSelf: "center", fontSize: 13, color: FAINT },
  keys: { flexDirection: "row", gap: 8, marginTop: 16 },
  go: { height: 40, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  wide: { flex: 1, backgroundColor: colors.ink },
  round: { width: 40, backgroundColor: W6 },
  roundOn: { backgroundColor: colors.ink },
  leave: { backgroundColor: LEAVE },
  goText: { fontSize: 14, fontWeight: "500", letterSpacing: -0.14, color: colors.surface },
  leaveText: { color: "#fff" },
  pressed: { transform: [{ scale: 0.96 }] },
});
