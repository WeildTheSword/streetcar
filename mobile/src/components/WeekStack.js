import { useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors } from "../theme";
import { colons } from "../lib/prose";
import { usePress } from "./motion";

/* ══ WeekStack ═══════════════════════════════════════════
   This week's tasks as a stack, after Watermelon's ListStack: folded,
   the first task sits in front and the rest tuck in behind it, each a
   little higher and smaller; "Show all" springs them apart into a list,
   "Show less" folds them back. */

/* tall enough for the title, the detail and the meta line under them */
const ROW_H = 84;
const GAP = 8;
/* folded: how far each card behind peeks out above the one in front, and how much smaller it is */
const PEEK = 9;
const SHRINK = 0.05;
/* how many cards behind still show when folded */
const BEHIND = 2;
const SPRING = { stiffness: 200, damping: 23, mass: 1, useNativeDriver: false };

/** `actions`: { title, detail, meta, done }, the first in front. */
export function WeekStack({ actions }) {
  const [open, setOpen] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const press = usePress();
  const n = actions.length;
  const top = Math.min(BEHIND, n - 1) * PEEK;
  const doneCount = actions.filter((a) => a.done).length;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    Animated.spring(progress, { toValue: next ? 1 : 0, ...SPRING }).start();
  };

  const height = progress.interpolate({ inputRange: [0, 1], outputRange: [top + ROW_H, n * (ROW_H + GAP) - GAP] });

  return (
    <View testID="week-stack">
      <View style={styles.head}>
        <Text style={styles.eyebrow}>THIS WEEK</Text>
        <Text testID="week-done" style={styles.count}>
          {doneCount} of {n} done
        </Text>
      </View>
      <Animated.View style={{ height }}>
        {/* the first in front: zIndex stacks them, in reading order */}
        {actions.map((a, k) => {
            const depth = Math.min(k, BEHIND + 1);
            const y = progress.interpolate({ inputRange: [0, 1], outputRange: [top - depth * PEEK, k * (ROW_H + GAP)] });
            const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [1 - depth * SHRINK, 1] });
            /* folded, those past the last that peeks fade away behind */
            const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [k > BEHIND ? 0 : 1, 1] });
            return (
              <Animated.View
                key={a.title}
                testID="week-row"
                accessible
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !!a.done }}
                accessibilityLabel={[a.title, colons(a.detail), colons(a.meta)]
                  .filter(Boolean)
                  .map((part) => part.replace(/\.$/, ""))
                  .join(". ")}
                style={[styles.row, { zIndex: n - k, opacity, transform: [{ translateY: y }, { scale }] }]}
              >
                <View style={[styles.mark, a.done && styles.markDone]}>
                  <Ionicons name={a.done ? "checkmark" : "ellipse-outline"} size={a.done ? 20 : 18} color={a.done ? "#fff" : colors.muted2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, a.done && styles.titleDone]} numberOfLines={1}>
                    {a.title}
                  </Text>
                  <Text style={styles.detail} numberOfLines={1}>
                    {colons(a.detail)}
                  </Text>
                  {a.meta ? (
                    <Text testID="week-meta" style={styles.meta} numberOfLines={1}>
                      {colons(a.meta)}
                    </Text>
                  ) : null}
                </View>
              </Animated.View>
            );
          })}
      </Animated.View>
      {n > 1 && (
        <Animated.View style={{ transform: [{ scale: press.scale }], alignSelf: "center" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={open ? "Show less" : `Show all ${n}`}
            onPress={toggle}
            onPressIn={press.onPressIn}
            onPressOut={press.onPressOut}
            style={styles.toggle}
          >
            <Text style={styles.toggleText}>{open ? "Show less" : `Show all ${n}`}</Text>
            <Ionicons name={open ? "chevron-up" : "chevron-down"} size={14} color={colors.ink} />
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10, marginHorizontal: 4 },
  eyebrow: { fontSize: 12, fontWeight: "600", letterSpacing: 1.2, color: colors.muted },
  count: { fontSize: 12, color: colors.muted, fontVariant: ["tabular-nums"] },
  row: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: ROW_H,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: "#e6e6ef",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  mark: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#f1f0ec" },
  markDone: { backgroundColor: colors.green },
  title: { fontSize: 15, fontWeight: "600", color: colors.ink },
  titleDone: { color: colors.muted, textDecorationLine: "line-through" },
  detail: { marginTop: 2, fontSize: 13, color: colors.muted },
  meta: { marginTop: 2, fontSize: 11.5, color: colors.muted2 },
  toggle: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1.2,
    borderColor: "#e6e6ef",
  },
  toggleText: { fontSize: 14, fontWeight: "600", color: colors.ink },
});
