import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ChatAvatar } from "../chat/ChatAvatar";
import { Shine } from "../Shine";
import { Button, ErrorText } from "../ui";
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
   the numbers. Nothing shows when no meeting is to come. */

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
        <ChatAvatar person={person} size={40} />
      </Animated.View>
    </View>
  );
}

/** "Message Bill": opens the conversation with the advisor and goes to it. */
function MessageAdvisor({ userId, first }) {
  const { openChat } = useChat();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      const chat = await openChat({ userId });
      router.push(`/messages/${chat.id}`);
    } catch {
      setError("Could not open the chat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ alignItems: "flex-end" }}>
      <Button title={`Message ${first}`} busy={busy} onPress={open} style={styles.message} />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/** The pill itself, moving on every second until the meeting is over. */
function Pill({ appointments }) {
  const now = useNow(1000);
  const still = useStill();
  const [arrive] = useState(() => new Animated.Value(0));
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
        <View style={styles.inner}>
          <View style={styles.who}>
            <WavingAvatar person={person} still={still} />
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                Meet {first} at {clockTime(start)}
              </Text>
              <Text style={styles.where}>
                {dayLabel(start, now)} in {ADVISING_ROOM}
              </Text>
            </View>
          </View>
          <View style={styles.bottom}>
            {digits ? (
              <View accessible accessibilityRole="timer" accessibilityLabel={`Starts in ${digits}`}>
                <Text style={styles.label}>STARTS IN</Text>
                <FlipDigits text={digits} still={still} />
              </View>
            ) : (
              <View accessible accessibilityRole="timer" accessibilityLabel="Under way now" style={styles.now}>
                <View style={styles.nowDot} />
                <Text style={styles.nowText}>Now</Text>
              </View>
            )}
            {appointment.withId != null && <MessageAdvisor userId={appointment.withId} first={first} />}
          </View>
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
  pill: { borderRadius: 28, borderWidth: 1, borderColor: "#d3e6d8", backgroundColor: "#e9f4ea" },
  inner: { padding: 10, paddingLeft: 10, gap: 10 },
  who: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, overflow: "hidden", backgroundColor: "#fff" },
  title: { fontFamily: SERIF, fontSize: 19, fontWeight: "700", color: "#1e3d2f" },
  where: { fontSize: 14, color: "#2f4d3e", marginTop: 1 },
  bottom: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 10, paddingLeft: 4 },
  label: { fontSize: 11, fontWeight: "700", letterSpacing: 1.3, color: "#3f6b55", marginBottom: 4 },
  digits: { flexDirection: "row", alignItems: "center", gap: 3 },
  tile: { width: 19, height: 27, borderRadius: 6, borderWidth: 1, borderColor: "#cfe3d5", backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  tileText: { fontSize: 15, fontWeight: "800", color: "#1e3d2f", fontVariant: ["tabular-nums"] },
  colon: { fontSize: 15, fontWeight: "700", color: "#3f6b55" },
  now: { flexDirection: "row", alignItems: "center", gap: 8, height: 28, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: "#cfe3d5", backgroundColor: "#fff" },
  nowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#1f7a4d" },
  nowText: { fontSize: 14, fontWeight: "700", color: "#1e3d2f" },
  message: { minHeight: 34, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999, backgroundColor: GREEN },
});
