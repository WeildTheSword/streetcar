import { useEffect, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../../lib/session";
import { useGuide } from "../../lib/useGuide";
import { colors, radius } from "../../theme";
import { Dawn } from "./Dawn";
import { keyDelay } from "./eyes";
import { tourFor } from "./steps";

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

/** The tour itself, from its first step; mounted only while it is due. */
function Tour({ role, tabs, onFinish }) {
  const insets = useSafeAreaInsets();
  /* off screen (another screen pushed over the tabs), her frame loop rests */
  const focused = useIsFocused();
  /* until the tour is rewritten for the new tabs (Task 27), a step about a tab
     that is not in the bar is left out */
  const steps = tourFor(role).filter((s) => !s.tab || tabs.some((t) => t.name === s.tab));
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;
  const shown = useTyping(step.body);

  /* a step about a tab: a glance down toward it in the tab bar */
  const tab = step.tab ? tabs.findIndex((t) => t.name === step.tab) : -1;
  const toward = tab >= 0 ? { x: ((tab + 0.5) / tabs.length - DAWN_AT) * 2, y: 1 } : null;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View
        testID="dawn-guide"
        accessibilityRole="summary"
        style={[styles.card, { bottom: insets.bottom + TAB_BAR_H + 10 }]}
      >
        <View style={styles.row}>
          <Dawn size={64} follow={60} bounce={30} cue={index} toward={toward} active={focused} />
          <View style={styles.bubble}>
            <Text accessibilityRole="header" style={styles.title}>
              {step.title}
            </Text>
            {/* the whole line for a screen reader; the typed part for the eye */}
            <Text accessibilityLabel={step.body} style={styles.body}>
              {shown}
            </Text>
          </View>
        </View>
        <View style={styles.footer}>
          <Text style={styles.count}>
            {index + 1} of {steps.length}
          </Text>
          <View style={styles.actions}>
            {!last && (
              <Pressable accessibilityRole="button" accessibilityLabel="Skip" onPress={onFinish} style={styles.skip} hitSlop={8}>
                <Text style={styles.skipText}>Skip</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={last ? "Got it" : "Next"}
              onPress={() => (last ? onFinish() : setIndex(index + 1))}
              style={styles.next}
            >
              <Text style={styles.nextText}>{last ? "Got it" : "Next"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

/**
 * Dawn's tour of one side (SCRUM-162). It shows once per account: the first
 * time a new account reaches its side, after its character and, for a
 * student, the onboarding. Finished or skipped, it is remembered in the
 * keychain; Account can bring it back.
 */
export function DawnGuide({ role, tabs }) {
  const { session } = useSession();
  const { due, finish } = useGuide(session);
  if (!due) return null;
  return <Tour role={role} tabs={tabs} onFinish={finish} />;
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
  title: { fontSize: 14.5, fontWeight: "700", color: colors.ink },
  body: { marginTop: 3, fontSize: 13.5, lineHeight: 19, color: colors.ink2 },
  footer: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  count: { fontSize: 12, color: colors.muted2, fontVariant: ["tabular-nums"] },
  actions: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 6 },
  skip: { paddingHorizontal: 12, paddingVertical: 8 },
  skipText: { fontSize: 14, fontWeight: "600", color: colors.muted },
  next: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius, backgroundColor: colors.ink },
  nextText: { fontSize: 14, fontWeight: "600", color: "#fff" },
});
