import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { ChatAvatar } from "../chat/ChatAvatar";
import { Shine } from "../Shine";
import { ErrorText } from "../ui";
import { api } from "../../lib/api";
import { useChat } from "../../lib/useChat";
import { useNow } from "../../lib/useNow";
import {
  ADVISING_ROOM,
  clockTime,
  countdownDigits,
  dayLabel,
  firstNameOf,
  nextMeeting,
} from "../../lib/advisingMeeting";

/* ══ MeetingPill ═════════════════════════════════════════
   The student's next advising meeting at the top of the portal, as the
   website's AdvisingMeetingCard (SCRUM-204): a pastel green pill that slides
   down on arrival with a soft shine sweeping over it every 3 s, the advisor
   gently waving, who and when, a countdown whose digits flip as they change,
   and a button to message the advisor. Under Reduce Motion nothing moves but
   the numbers. Nothing shows when no meeting is to come.
   On the phone it is a two-row card (revised S16): who, when and where beside
   a round Message button; then, under a hairline, the time left (or Now)
   beside All sessions. Nothing in it is cut or squeezed at 390 pt. */

const AVATAR = 56;

const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const SERIF = Platform.select({ ios: "Georgia", default: "serif" });

/** Whether Reduce Motion is on: null until known, so nothing starts before it is. */
function useStill() {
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

/** One digit tile; a new one (its digit changed) flips in unless `flip` is off. */
function Digit({ ch, flip }) {
  const [turn] = useState(() => new Animated.Value(flip ? 0 : 1));
  useEffect(() => {
    if (!flip) return undefined;
    const run = Animated.timing(turn, { toValue: 1, duration: 500, easing: Easing.inOut(Easing.ease), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [flip, turn]);
  return (
    <Animated.View
      testID="flip-digit"
      style={[
        styles.tile,
        { transform: [{ perspective: 200 }, { rotateX: turn.interpolate({ inputRange: [0, 1], outputRange: ["-90deg", "0deg"] }) }] },
      ]}
    >
      <Text style={styles.tileText}>{ch}</Text>
    </Animated.View>
  );
}

/** "HH:MM:SS" as white tiles, the digits that changed since the last tick flipping in. */
function FlipDigits({ text, still }) {
  const [seen, setSeen] = useState({ text, before: text });
  if (seen.text !== text) setSeen({ text, before: seen.text });
  return (
    <View style={styles.digits}>
      {[...text].map((ch, i) =>
        ch === ":" ? (
          <Text key={`c${i}`} style={styles.colon}>:</Text>
        ) : (
          <Digit key={`${i}-${ch}`} ch={ch} flip={still === false && seen.before[i] !== ch} />
        ),
      )}
    </View>
  );
}

/** The advisor's round picture, waving now and then: a few small turns, then a rest. */
function WavingAvatar({ person, still }) {
  const [tilt] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still !== false) return undefined;
    const to = (value, duration) => Animated.timing(tilt, { toValue: value, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true });
    // the website's wave keyframes over 3 s: -8, 8, -8, 8 a tenth apart, back to 0 by 60%, then a rest
    const wave = Animated.loop(Animated.sequence([to(-8, 300), to(8, 300), to(-8, 300), to(8, 300), to(0, 600), Animated.delay(1200)]));
    wave.start();
    return () => wave.stop();
  }, [still, tilt]);
  return (
    <View style={styles.avatar}>
      <Animated.View
        style={{
          transformOrigin: "50% 60%",
          transform: [{ rotate: tilt.interpolate({ inputRange: [-8, 8], outputRange: ["-8deg", "8deg"] }) }],
        }}
      >
        <ChatAvatar person={person} size={AVATAR} />
      </Animated.View>
    </View>
  );
}

/** "Message Bill", a round button: opens the conversation with the advisor and goes to it. */
function MessageAdvisor({ userId, first, onError }) {
  const { openChat } = useChat();
  const [busy, setBusy] = useState(false);

  async function open() {
    setBusy(true);
    onError(null);
    try {
      const chat = await openChat({ userId });
      router.push(`/messages/${chat.id}`);
    } catch {
      onError("Could not open the chat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Message ${first}`}
      accessibilityState={{ busy }}
      disabled={busy}
      onPress={open}
      style={({ pressed }) => [styles.message, pressed && { opacity: 0.8 }]}
    >
      {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="chatbox-outline" size={22} color="#fff" />}
    </Pressable>
  );
}

/** All sessions: to the advising sessions. Until My Path has its own section (Task 14) that is the Appointments page. */
function AllSessions() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="All sessions"
      onPress={() => router.push("/student-records/appointments")}
      style={({ pressed }) => [styles.all, pressed && { opacity: 0.6 }]}
    >
      <Text style={styles.allText}>All sessions</Text>
      <Ionicons name="arrow-down" size={16} color="#1e3d2f" />
    </Pressable>
  );
}

/** The pill itself, moving on every second until the meeting is over. */
function Pill({ appointments }) {
  const now = useNow(1000);
  const still = useStill();
  const [arrive] = useState(() => new Animated.Value(0));
  const [error, setError] = useState(null);
  const next = nextMeeting(appointments, now);
  const shown = next != null;

  useEffect(() => {
    if (!shown || still === null) return undefined;
    if (still) {
      arrive.setValue(1);
      return undefined;
    }
    const run = Animated.timing(arrive, { toValue: 1, duration: 600, easing: EASE_OUT, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [shown, still, arrive]);

  if (!next) return null;
  const { appointment, start } = next;
  const first = firstNameOf(appointment.withName);
  const digits = countdownDigits(start, now);
  const person = { userId: appointment.withId, name: appointment.withName, role: "ADVISOR", character: appointment.withCharacter ?? null };

  return (
    <Animated.View
      testID="meeting-pill"
      accessibilityLabel="Your next advising meeting"
      style={{
        opacity: still === false ? arrive : 1,
        transform: [{ translateY: still === false ? arrive.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) : 0 }],
      }}
    >
      <Shine style={styles.pill} color="#ffffff" opacity={0.75} duration={1800} loop loopDelay={1200} deg={-10}>
        <View testID="pill-who" style={styles.who}>
          <WavingAvatar person={person} still={still} />
          <View style={styles.words}>
            <Text style={styles.title}>
              Meet {first} at {clockTime(start)}
            </Text>
            <Text style={styles.where}>
              {dayLabel(start, now)} in {ADVISING_ROOM}
            </Text>
          </View>
          {appointment.withId != null && <MessageAdvisor userId={appointment.withId} first={first} onError={setError} />}
        </View>
        <ErrorText>{error}</ErrorText>
        <View style={styles.rule} />
        <View testID="pill-time" style={styles.time}>
          {digits ? (
            <View accessible accessibilityRole="timer" accessibilityLabel={`Starts in ${digits}`} style={styles.left}>
              <Text style={styles.label}>STARTS IN</Text>
              <FlipDigits text={digits} still={still} />
            </View>
          ) : (
            <View accessible accessibilityRole="timer" accessibilityLabel="Under way now" style={styles.now}>
              <View style={styles.nowDot} />
              <Text style={styles.nowText}>Now</Text>
            </View>
          )}
          <AllSessions />
        </View>
      </Shine>
    </Animated.View>
  );
}

/** The next advising meeting, or nothing while it loads, when none is to come or when it cannot be read. */
export function MeetingPill() {
  const [appointments, setAppointments] = useState(null);
  useEffect(() => {
    let alive = true;
    api
      .myAppointments()
      .then((list) => alive && setAppointments(list ?? []))
      .catch(() => {}); // a shortcut: the Appointments page reports the error
    return () => {
      alive = false;
    };
  }, []);
  if (!appointments?.length) return null;
  return <Pill appointments={appointments} />;
}

const GREEN = "#2f5d4b";

const styles = StyleSheet.create({
  pill: { borderRadius: 26, borderWidth: 1, borderColor: "#d3e6d8", backgroundColor: "#e9f4ea", padding: 14, paddingBottom: 6 },
  who: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, overflow: "hidden", backgroundColor: "#fff", flexShrink: 0 },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: SERIF, fontSize: 19, fontWeight: "700", color: "#1e3d2f" },
  where: { fontSize: 14, color: "#2f4d3e", marginTop: 2 },
  rule: { height: 1, backgroundColor: "#cfe3d5", marginTop: 12 },
  time: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, minHeight: 52 },
  left: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  label: { fontSize: 11, fontWeight: "700", letterSpacing: 1.6, color: "#3f6b55" },
  digits: { flexDirection: "row", alignItems: "center", gap: 3 },
  tile: { width: 19, height: 27, borderRadius: 6, borderWidth: 1, borderColor: "#cfe3d5", backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  tileText: { fontSize: 15, fontWeight: "800", color: "#1e3d2f", fontVariant: ["tabular-nums"] },
  colon: { fontSize: 15, fontWeight: "700", color: "#3f6b55" },
  now: { flexDirection: "row", alignItems: "center", gap: 8, height: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: "#cfe3d5", backgroundColor: "#fff" },
  nowDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#1f7a4d" },
  nowText: { fontSize: 15, fontWeight: "700", color: "#1e3d2f" },
  message: { width: 48, minWidth: 44, minHeight: 44, height: 48, borderRadius: 24, flexShrink: 0, alignItems: "center", justifyContent: "center", backgroundColor: GREEN },
  all: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, flexShrink: 0, paddingLeft: 8 },
  allText: { fontSize: 15, fontWeight: "600", color: "#1e3d2f", textDecorationLine: "underline" },
});
