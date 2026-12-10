import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useIsFocused, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../../lib/api";
import { isOver } from "../../lib/countdown";
import { useSession } from "../../lib/session";
import { useGuide } from "../../lib/useGuide";
import { useHuddleState } from "../../lib/useHuddle";
import { colors, radius } from "../../theme";
import { fitFor } from "../PathDeck";
import { usePortalGoal } from "../student/ChangeGoalSheet";
import { Dawn } from "./Dawn";
import { keyDelay } from "./eyes";
import { INTRO, advisorSteps, studentSteps } from "./steps";
import { measureTourTargets, useTourTarget } from "./targets";

/* the standard tab bar's height above the home indicator, pt */
const TAB_BAR_H = 49;
/* where Dawn sits across the screen, as a fraction of its width, for working out a glance at a tab */
const DAWN_AT = 0.16;

/** Her line typed one letter at a time, about 38 ms a key with a little jitter.
 *  Under Reduce Motion the whole line is there at once. */
function useTyping(text) {
  const [still, setStill] = useState(null);
  const [typed, setTyped] = useState({ text: null, count: 0 });

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (still !== false) return undefined;
    let count = 0;
    let timer = null;
    const key = () => {
      count += 1;
      setTyped({ text, count });
      if (count < text.length) timer = setTimeout(key, keyDelay());
    };
    timer = setTimeout(key, keyDelay());
    return () => clearTimeout(timer);
  }, [text, still]);

  if (still !== false) return still === null ? "" : text;
  return typed.text === text ? text.slice(0, typed.count) : "";
}

/* how far the ring stands off the place it rings, pt */
const RING_PAD = 6;
/* how long a page's animated scroll to a step's place takes to settle, ms; measured at each,
   since a page whose sections load late (Courses) scrolls again as they arrive */
const SETTLE_MS = [450, 1200, 2000];
/* the dimmed screen around the ring */
const DIM = "rgba(15, 16, 17, 0.32)";
/* the sides that have a tour (as on the web, an alum has none) */
const TOURED = { STUDENT: "/student", ADVISOR: "/advisor" };

/** The address of one of the side's tabs: `index` is the side itself. */
const hrefOf = (base, tab) => (tab === "index" ? base : `${base}/${tab}`);

/** The ring around a measured place, in the overlay's own coordinates, or null when nothing is measured. */
function ringOf(box, origin) {
  if (!box || !(box.width > 0) || !(box.height > 0)) return null;
  return {
    left: box.x - origin.x - RING_PAD,
    top: box.y - origin.y - RING_PAD,
    width: box.width + RING_PAD * 2,
    height: box.height + RING_PAD * 2,
  };
}

/** The screen dimmed everywhere but the ring: four pieces around it. */
function Dim({ ring }) {
  const below = ring.top + ring.height;
  const right = ring.left + ring.width;
  const pieces = [
    { left: 0, right: 0, top: 0, height: Math.max(0, ring.top) },
    { left: 0, right: 0, top: Math.max(0, below), bottom: 0 },
    { left: 0, width: Math.max(0, ring.left), top: ring.top, height: ring.height },
    { left: Math.max(0, right), right: 0, top: ring.top, height: ring.height },
  ];
  return pieces.map((piece, i) => (
    <View key={i} testID="tour-dim" pointerEvents="none" style={[styles.dim, piece]} />
  ));
}

/**
 * The tour itself, from Dawn's introduction; mounted only while it is due.
 * `steps` follow the introduction; a step on another tab switches there
 * first (S26), and a step whose place is measured on screen rings it.
 */
function Tour({ base, steps, tabs, onFinish }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  /* off screen (another screen pushed over the tabs), her frame loop rests */
  const focused = useIsFocused();
  const all = [INTRO, ...steps];
  const [index, setIndex] = useState(0);
  const step = all[index];
  const last = index === all.length - 1;
  const shown = useTyping(step.body);

  /* where the overlay sits in the window (below a huddle bar, say), and its size */
  const overlay = useRef(null);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const placed = (event) => {
    const { width = 0, height = 0 } = event?.nativeEvent?.layout ?? {};
    setSize({ width, height });
    overlay.current?.measureInWindow((x, y) => setOrigin((o) => (o.x === x && o.y === y ? o : { x, y })));
  };

  const ring = ringOf(useTourTarget(step.target), origin);

  const go = (to) => {
    setIndex(to);
    const { tab, params } = all[to];
    if (!tab) return;
    const href = hrefOf(base, tab);
    /* a step with params asks its page for something (scroll to a section) even when already there */
    if (params) router.navigate({ pathname: href, params });
    else if (pathname !== href) router.navigate(href);
  };

  /* each step measures its places again, now and once a scroll to it has settled:
     a scroll moves a place without laying it out again */
  useEffect(() => {
    measureTourTargets();
    const settled = SETTLE_MS.map((ms) => setTimeout(measureTourTargets, ms));
    return () => settled.forEach(clearTimeout);
  }, [index]);

  /* a glance at the ring, or down at the step's tab in the tab bar */
  const cardBottom = insets.bottom + TAB_BAR_H + 10;
  let toward = null;
  if (ring && size.width) {
    const dawn = { x: 12 + 14 + 32, y: size.height - cardBottom - 110 };
    toward = { x: ring.left + ring.width / 2 - dawn.x, y: ring.top + ring.height / 2 - dawn.y };
  } else if (step.tab) {
    const tab = tabs.findIndex((t) => t.name === step.tab);
    if (tab >= 0) toward = { x: ((tab + 0.5) / tabs.length - DAWN_AT) * 2, y: 1 };
  }

  return (
    <View ref={overlay} testID="dawn-tour" pointerEvents="box-none" style={StyleSheet.absoluteFill} onLayout={placed}>
      {ring ? (
        <>
          <Dim ring={ring} />
          <View testID="tour-ring" pointerEvents="none" style={[styles.ring, ring]} />
        </>
      ) : null}
      <View testID="dawn-guide" accessibilityRole="summary" style={[styles.card, { bottom: cardBottom }]}>
        <View style={styles.row}>
          <Dawn size={64} follow={60} bounce={30} cue={index} toward={toward} active={focused} />
          <View style={styles.bubble}>
            <View style={styles.head}>
              <Text accessibilityRole="header" style={styles.title}>
                {step.title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Skip walkthrough"
                onPress={onFinish}
                style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name="close" size={18} color={colors.muted} />
              </Pressable>
            </View>
            {/* the whole line for a screen reader; the typed part for the eye */}
            <Text testID="dawn-line" accessibilityLabel={step.body} style={styles.body}>
              {shown}
            </Text>
          </View>
        </View>
        <View style={styles.footer}>
          {step.intro ? null : (
            <>
              <View style={styles.dots}>
                {steps.map((item, i) => (
                  <View key={item.title} style={[styles.dot, i < index && styles.dotOn]} />
                ))}
              </View>
              <Text testID="tour-count" style={styles.count}>
                {index} of {steps.length}
              </Text>
            </>
          )}
          <View style={styles.actions}>
            {index > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={() => go(index - 1)}
                style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name="chevron-back" size={16} color={colors.ink} />
                <Text style={styles.backText}>Back</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={last ? "Got it" : "Next"}
              onPress={() => (last ? onFinish() : go(index + 1))}
              style={({ pressed }) => [styles.next, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.nextText}>{last ? "Got it" : "Next"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

/** The student's tour, once the portal is read: it speaks from the fit for the goal's role. */
function StudentSteps({ portal, tabs, onFinish }) {
  const [goal] = usePortalGoal(portal);
  const steps = studentSteps({ percent: fitFor(portal, goal.role), role: goal.role ?? "" });
  return <Tour base={TOURED.STUDENT} steps={steps} tabs={tabs} onFinish={onFinish} />;
}

/** Reads the student's portal (GET /students/{id}); if it cannot be read, the tour waits for the next launch. */
function StudentTour({ session, tabs, onFinish }) {
  const [portal, setPortal] = useState(null);
  useEffect(() => {
    let alive = true;
    api
      .student(session.profileId)
      .then((read) => alive && setPortal(read ?? false))
      .catch(() => alive && setPortal(false));
    return () => {
      alive = false;
    };
  }, [session.profileId]);
  if (!portal) return null;
  return <StudentSteps portal={portal} tabs={tabs} onFinish={onFinish} />;
}

const byStart = (a, b) => new Date(a.startsAt) - new Date(b.startsAt);

/**
 * The advisor's tour of Today. Its first step names the meeting Today's Next up
 * card shows (the one under way, else the first of today's still to come), as
 * TodayView picks it; with none, or when the day cannot be read, it speaks generally.
 */
function AdvisorTour({ session, tabs, onFinish }) {
  const { huddle } = useHuddleState();
  const [day, setDay] = useState(null);
  useEffect(() => {
    let alive = true;
    Promise.all([api.advisorDashboard(session.profileId), api.advisorAppointments()])
      .then(([dashboard, board]) => alive && setDay({ schedule: dashboard?.schedule ?? [], board: board ?? [], at: Date.now() }))
      .catch(() => alive && setDay({ schedule: [], board: [], at: Date.now() }));
    return () => {
      alive = false;
    };
  }, [session.profileId]);
  if (!day) return null;

  const scheduled = new Set(day.schedule.map((a) => String(a.id)));
  const liveId = huddle?.appointmentId ?? null;
  const todays = day.board.filter((a) => scheduled.has(String(a.id))).sort(byStart);
  const next =
    todays.find((a) => a.id === liveId && !a.endedAt) ??
    todays.find((a) => !a.endedAt && (a.id === liveId || !isOver(new Date(a.startsAt), day.at))) ??
    null;
  const steps = advisorSteps({ advisorName: session.displayName, next });
  return <Tour base={TOURED.ADVISOR} steps={steps} tabs={tabs} onFinish={onFinish} />;
}

/**
 * Dawn's tour of one side (S26, A11). It shows once per account: the first
 * time a new account reaches its side, after its character and, for a
 * student, the onboarding. Finished or closed, it is remembered in the
 * keychain; the account sheet's Show the tour again brings it back. An alum
 * has no tour, as on the web.
 */
export function DawnGuide({ role, tabs }) {
  const { session } = useSession();
  const { due, finish } = useGuide(session);
  if (!due || !TOURED[role]) return null;
  const Side = role === "ADVISOR" ? AdvisorTour : StudentTour;
  return <Side session={session} tabs={tabs} onFinish={finish} />;
}

const styles = StyleSheet.create({
  card: {
    position: "absolute",
    left: 12,
    right: 12,
    padding: 14,
    borderRadius: radius + 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
    shadowColor: "#000",
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  bubble: {
    flex: 1,
    minHeight: 64,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius,
    backgroundColor: colors.sidebar,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  title: { flex: 1, paddingTop: 2, fontSize: 14.5, fontWeight: "700", color: colors.ink },
  close: { minWidth: 44, minHeight: 44, marginTop: -12, marginRight: -12, alignItems: "center", justifyContent: "center" },
  body: { marginTop: 3, fontSize: 13.5, lineHeight: 19, color: colors.ink2 },
  footer: { flexDirection: "row", alignItems: "center", marginTop: 12, gap: 8 },
  dots: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.hairlineStrong },
  dotOn: { backgroundColor: colors.burgundy },
  count: { fontSize: 12, color: colors.muted2, fontVariant: ["tabular-nums"] },
  actions: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 8 },
  back: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  backText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  next: { minHeight: 44, justifyContent: "center", paddingHorizontal: 18, borderRadius: radius, backgroundColor: colors.ink },
  nextText: { fontSize: 14, fontWeight: "600", color: "#fff" },
  ring: { position: "absolute", borderWidth: 3, borderColor: colors.burgundy, borderRadius: radius + 6 },
  dim: { position: "absolute", backgroundColor: DIM },
});
