import { useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, radius } from "../theme";
import { colons } from "../lib/prose";
import { api } from "../lib/api";
import { usePress } from "./motion";
import { SaveError } from "./SaveError";
import { Button, Field } from "./ui";
import { DateField } from "./kit";

/* ══ WeekStack ═══════════════════════════════════════════
   This week's tasks as a stack, after Watermelon's ListStack: folded,
   the first task sits in front and the rest tuck in behind it, each a
   little higher and smaller; "Show all" springs them apart into a list,
   "Show less" folds them back. Add an action opens a form under them (S20):
   a title, details and a due day picked on the date wheel. */

/* tall enough for the title, the detail and the meta line under them */
const ROW_H = 84;
const GAP = 8;
/* folded: how far each card behind peeks out above the one in front, and how much smaller it is */
const PEEK = 9;
const SHRINK = 0.05;
/* how many cards behind still show when folded */
const BEHIND = 2;
const SPRING = { stiffness: 200, damping: 23, mass: 1, useNativeDriver: false };

/* `due` is the picked day, "YYYY-MM-DD", or "" */
const EMPTY_FORM = { title: "", detail: "", due: "" };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The due day as the action's meta reads it, "Fri, Dec 11", from "2026-12-11"; "" when none is picked. */
export function dueLabel(day) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day ?? "");
  if (!match) return "";
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

/** An action the student added themselves; only these can be removed. */
const isOwn = (action) => action.key?.startsWith("c-");

/**
 * `actions`: { key, title, detail, meta, done }, the first in front. A tick, an add and a remove save
 * through the API; a tick shows at once and is put back, with an error line, if the save fails.
 */
export function WeekStack({ actions: given }) {
  const [actions, setActions] = useState(given);
  const [seen, setSeen] = useState(given);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  /* a fresh list from the screen replaces ours */
  if (given !== seen) {
    setSeen(given);
    setActions(given);
  }
  const [open, setOpen] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const press = usePress();
  const n = actions.length;
  const top = Math.min(BEHIND, n - 1) * PEEK;
  const doneCount = actions.filter((a) => a.done).length;

  const save = async (change, call) => {
    const before = actions;
    setError("");
    setActions(change(before));
    try {
      setActions(await call());
    } catch {
      setActions(before);
      setError("Could not save that. Please try again.");
    }
  };
  const tick = (a) => save((list) => list.map((x) => (x.key === a.key ? { ...x, done: !a.done } : x)), () => api.setWeeklyAction(a.key, !a.done));
  const remove = (a) => save((list) => list.filter((x) => x.key !== a.key), () => api.removeWeeklyAction(a.key));

  const closeForm = () => {
    setAdding(false);
    setForm(EMPTY_FORM);
    setFormError("");
  };
  const submit = async () => {
    setSaving(true);
    setFormError("");
    try {
      setActions(await api.addWeeklyAction({ title: form.title, detail: form.detail, due: dueLabel(form.due) }));
      closeForm();
    } catch (failure) {
      setFormError(failure.message);
    } finally {
      setSaving(false);
    }
  };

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
                key={a.key ?? a.title}
                testID="week-row"
                style={[styles.row, { zIndex: n - k, opacity, transform: [{ translateY: y }, { scale }] }]}
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: !!a.done }}
                  accessibilityLabel={a.done ? `Mark ${a.title} not done` : `Mark ${a.title} done`}
                  hitSlop={8}
                  onPress={() => tick(a)}
                  style={[styles.mark, a.done && styles.markDone]}
                >
                  <Ionicons name={a.done ? "checkmark" : "ellipse-outline"} size={a.done ? 20 : 18} color={a.done ? "#fff" : colors.muted2} />
                </Pressable>
                <View
                  testID="week-text"
                  accessible
                  accessibilityLabel={[a.title, colons(a.detail), colons(a.meta)]
                    .filter(Boolean)
                    .map((part) => part.replace(/\.$/, ""))
                    .join(". ")}
                  style={{ flex: 1 }}
                >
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
                {isOwn(a) && (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${a.title}`} onPress={() => remove(a)} style={styles.remove}>
                    <Ionicons name="close" size={18} color={colors.muted2} />
                  </Pressable>
                )}
              </Animated.View>
            );
          })}
      </Animated.View>
      <View style={styles.actions}>
        {n > 1 && (
          <Animated.View style={{ transform: [{ scale: press.scale }] }}>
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
        {/* the form takes its place while it is open, as on the web */}
        {!adding && (
          <Pressable accessibilityRole="button" accessibilityLabel="Add an action" onPress={() => setAdding(true)} style={styles.toggle}>
            <Ionicons name="add" size={16} color={colors.ink} />
            <Text style={styles.toggleText}>Add an action</Text>
          </Pressable>
        )}
      </View>
      <SaveError message={error} />
      {adding && (
        <View testID="week-form" style={styles.form}>
          <Text style={styles.eyebrow}>ADD AN ACTION</Text>
          <Field label="Title" accessibilityLabel="Title" value={form.title} maxLength={120} onChangeText={(v) => setForm((f) => ({ ...f, title: v }))} />
          <Field label="Details" accessibilityLabel="Details" value={form.detail} maxLength={300} multiline onChangeText={(v) => setForm((f) => ({ ...f, detail: v }))} />
          <DateField label="Due" value={form.due || null} onChange={(day) => setForm((f) => ({ ...f, due: day }))} />
          <SaveError message={formError} />
          <View style={styles.formButtons}>
            <Button title="Cancel" variant="secondary" onPress={closeForm} style={styles.formButton} />
            <Button title="Save" onPress={submit} busy={saving} style={styles.formButton} />
          </View>
        </View>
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
  actions: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 10, marginTop: 12 },
  remove: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", marginRight: -8 },
  form: { marginTop: 12, padding: 16, gap: 4, borderRadius: radius, borderWidth: 1.2, borderColor: "#e6e6ef", backgroundColor: colors.sidebar },
  formButtons: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 14 },
  formButton: { minHeight: 44, minWidth: 96, flexShrink: 0 },
  toggle: {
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
