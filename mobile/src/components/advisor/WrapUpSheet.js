import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Portrait } from "../character/Portrait";
import { DateField, Sheet } from "../kit";
import { api } from "../../lib/api";
import { clockTime, firstNameOf } from "../../lib/advisingMeeting";
import { isOver, sameDay } from "../../lib/countdown";
import { useHuddleState } from "../../lib/useHuddle";
import { useLoad } from "../../lib/useLoad";
import { useNow } from "../../lib/useNow";
import { useSession } from "../../lib/session";
import { colors, radius, type } from "../../theme";

/* ══ Wrap-up ════════════════════════════════════════════
   The wrap-up when the advisor finishes a meeting (A14), after the web's
   WrapUpDialog as a full-height sheet: the session's tags, private notes
   only advisors see, and an optional next session with its own tags. Save
   and finish calls POST /advisor/appointments/{id}/finish, which ends the
   huddle; Back to the huddle closes it without saving. */

const FALLBACK = "Could not finish the meeting. Please try again.";

/* the server's own words for a refused wrap-up (400 or 409), or none: anything else asks to try again */
const serverMessage = (error) =>
  (error?.status === 400 || error?.status === 409) && error.message && !/^Request failed \(\d+\)\.$/.test(error.message)
    ? error.message
    : null;

const byStart = (a, b) => new Date(a.startsAt) - new Date(b.startsAt);

/**
 * The wrap-up of session `appointmentId`. `onClose` is Back to the huddle (and the X);
 * `onFinished(result)` gets the server's {finished, next} once it is saved.
 */
export function WrapUpSheet({ appointmentId, onClose, onFinished }) {
  const { session } = useSession();
  const { huddle } = useHuddleState();
  const now = useNow(1000);
  const [tags, setTags] = useState(null);
  const [draft, setDraft] = useState("");
  const [notes, setNotes] = useState("");
  const [nextAt, setNextAt] = useState(null);
  const [nextTags, setNextTags] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const loadDay = useCallback(async () => {
    const [board, dashboard] = await Promise.all([
      api.advisorAppointments(),
      api.advisorDashboard(session.profileId).catch(() => null),
    ]);
    return { board: board ?? [], schedule: dashboard?.schedule ?? null };
  }, [session.profileId]);
  const day = useLoad(loadDay);

  const id = String(appointmentId);
  const board = day.data?.board ?? [];
  const fromHuddle =
    huddle && String(huddle.appointmentId) === id
      ? { id: huddle.appointmentId, studentId: huddle.with.id, studentName: huddle.with.name, character: huddle.with.character ?? null, startsAt: huddle.startsAt, tags: [] }
      : null;
  /* the board's entry, else the huddle's own (a read can lag a huddle just started) */
  const appointment = board.find((a) => String(a.id) === id) ?? fromHuddle;

  /* who Today moves on to: the next of today's scheduled sessions (students only) after this one */
  const scheduled = day.data?.schedule ? new Set(day.data.schedule.map((a) => String(a.id))) : null;
  const nextUp = appointment
    ? board
        .filter((a) => String(a.id) !== id && !a.endedAt && (scheduled ? scheduled.has(String(a.id)) : true))
        .filter((a) => sameDay(new Date(a.startsAt), new Date(now)) && !isOver(new Date(a.startsAt), now))
        .filter((a) => new Date(a.startsAt) >= new Date(appointment.startsAt))
        .sort(byStart)[0] ?? null
    : null;

  const shownTags = tags ?? appointment?.tags ?? [];

  const addDraft = (text = draft) => {
    const tag = text.trim().replace(/,$/, "").trim();
    if (tag && !shownTags.includes(tag)) setTags([...shownTags, tag]);
    setDraft("");
  };
  const typeDraft = (text) => {
    if (text.endsWith(",")) addDraft(text);
    else setDraft(text);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    const pending = draft.trim();
    const allTags = pending && !shownTags.includes(pending) ? [...shownTags, pending] : shownTags;
    try {
      const result = await api.finishAppointment(appointment.id, {
        tags: allTags.join(", "),
        notes: notes.trim() || null,
        nextStartsAt: nextAt || null,
        nextTags: nextTags.trim() || null,
      });
      onFinished?.(result);
    } catch (failure) {
      setError(serverMessage(failure) ?? FALLBACK);
    } finally {
      setSaving(false);
    }
  };

  const first = appointment ? firstNameOf(appointment.studentName) : "";
  const footer = appointment ? (
    <View style={styles.footer}>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Text style={styles.muted}>
        {nextUp
          ? `Saving ends the huddle. Today moves on to ${firstNameOf(nextUp.studentName)} at ${clockTime(new Date(nextUp.startsAt))}.`
          : "Saving ends the huddle."}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Save and finish"
        accessibilityState={{ disabled: saving }}
        disabled={saving}
        onPress={() => void save()}
        style={({ pressed }) => [styles.primary, (saving || pressed) && styles.dim]}
      >
        <Ionicons name="checkmark" size={18} color="#fff" />
        <Text style={styles.primaryText}>{saving ? "Saving…" : "Save and finish"}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to the huddle"
        onPress={onClose}
        style={({ pressed }) => [styles.secondary, pressed && styles.dim]}
      >
        <Text style={styles.secondaryText}>Back to the huddle</Text>
      </Pressable>
    </View>
  ) : null;

  return (
    <Sheet visible onClose={onClose} title="" footer={footer}>
      <View testID="wrap-up" style={styles.body}>
        {!appointment && day.loading ? <Text style={styles.muted}>Loading the session…</Text> : null}
        {!appointment && !day.loading ? <Text style={styles.muted}>Could not load the session.</Text> : null}
        {appointment ? (
          <>
            <Text style={type.eyebrow}>
              {`Finish meeting · Today, ${clockTime(new Date(appointment.startsAt))} to ${clockTime(new Date(now))}`}
            </Text>
            <Text accessibilityRole="header" style={styles.title}>{`Wrap up with ${first}.`}</Text>
            <View style={styles.intro}>
              <Portrait name={appointment.studentName} character={appointment.character ?? null} size={56} testID="wrap-up-portrait" />
              <Text style={[styles.muted, styles.grow]}>
                {`Thirty seconds now saves digging later. This goes on ${first}'s record, under Sessions.`}
              </Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Tags</Text>
              <View style={styles.tagBox}>
                {shownTags.map((tag) => (
                  <View key={tag} style={styles.chip}>
                    <Text style={styles.chipText}>{tag}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${tag}`}
                      onPress={() => setTags(shownTags.filter((t) => t !== tag))}
                      hitSlop={10}
                      style={styles.chipRemove}
                    >
                      <Ionicons name="close" size={14} color={colors.muted} />
                    </Pressable>
                  </View>
                ))}
                <TextInput
                  accessibilityLabel="Add a tag"
                  placeholder="Add a tag"
                  placeholderTextColor={colors.muted2}
                  value={draft}
                  onChangeText={typeDraft}
                  onSubmitEditing={() => addDraft()}
                  submitBehavior="submit"
                  returnKeyType="done"
                  style={styles.tagInput}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>
                Notes <Text style={styles.labelAside}>(only advisors see these)</Text>
              </Text>
              <TextInput
                accessibilityLabel="Notes (only advisors see these)"
                multiline
                value={notes}
                onChangeText={setNotes}
                textAlignVertical="top"
                style={[styles.input, styles.notes]}
              />
            </View>

            <DateField
              label="Next session (optional)"
              mode="datetime"
              value={nextAt}
              onChange={setNextAt}
              minimumDate={new Date(now)}
            />

            <View style={styles.field}>
              <Text style={styles.label}>Tags for it</Text>
              <TextInput
                accessibilityLabel="Tags for it"
                placeholder="Mock technical screen"
                placeholderTextColor={colors.muted2}
                value={nextTags}
                onChangeText={setNextTags}
                style={styles.input}
              />
            </View>
          </>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16 },
  title: { fontSize: 30, lineHeight: 34, fontWeight: "900", letterSpacing: -0.9, color: colors.ink },
  intro: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  grow: { flex: 1, minWidth: 0 },
  muted: { fontSize: 15, lineHeight: 21, color: colors.muted },
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: "700", color: colors.ink },
  labelAside: { fontWeight: "400", color: colors.muted },
  tagBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingLeft: 12,
    paddingRight: 6,
    minHeight: 32,
    borderRadius: 16,
    backgroundColor: colors.sidebar,
  },
  chipText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  chipRemove: { padding: 4 },
  tagInput: { flexGrow: 1, minWidth: 120, minHeight: 44, fontSize: 15, color: colors.ink },
  input: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
    fontSize: 16,
    color: colors.ink,
  },
  notes: { minHeight: 120 },
  footer: { gap: 10 },
  error: { fontSize: 14, color: colors.rose },
  primary: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 24,
    backgroundColor: colors.ink,
  },
  primaryText: { fontSize: 16, fontWeight: "700", color: "#fff" },
  secondary: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  secondaryText: { fontSize: 16, fontWeight: "600", color: colors.ink },
  dim: { opacity: 0.7 },
});
