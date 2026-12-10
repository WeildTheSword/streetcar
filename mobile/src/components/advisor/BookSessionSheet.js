import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Portrait } from "../character/Portrait";
import { DateField, Sheet } from "../kit";
import { api } from "../../lib/api";
import { colors, radius } from "../../theme";

/* ══ Book a session ═════════════════════════════════════
   The web's Book a session form as a sheet (A21): the student, picked from
   a searchable list, the date and time on the wheels (DateField, Decision 8)
   and the tags. Book session calls POST /advisor/appointments. */

const MISSING = "Choose a student and a date and time.";
const FALLBACK = "Unable to book that session. Please try again.";

/* the server's own words for a refused booking (400), or none: anything else asks to try again */
const serverMessage = (error) =>
  error?.status === 400 && error.message && !/^Request failed \(\d+\)\.$/.test(error.message) ? error.message : null;

/** The student field: the chosen one, and when open a search over the roster. */
function StudentPicker({ students, chosenId, onChoose }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const chosen = students.find((s) => s.id === chosenId) ?? null;
  const needle = query.trim().toLowerCase();
  const shown = students.filter((s) => !needle || s.name.toLowerCase().includes(needle));

  return (
    <View>
      <Text style={styles.label}>Student</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Student, ${chosen ? chosen.name : "Choose a student"}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((was) => !was)}
        style={[styles.input, styles.select, open && styles.inputOpen]}
      >
        <Text numberOfLines={1} style={[styles.value, !chosen && styles.placeholder]}>
          {chosen ? chosen.name : "Choose a student"}
        </Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
      </Pressable>
      {open ? (
        <View style={styles.menu}>
          <View style={[styles.input, styles.search]}>
            <TextInput
              accessibilityLabel="Search students"
              placeholder="Search"
              placeholderTextColor={colors.muted2}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.searchText}
            />
            <Ionicons name="search" size={18} color={colors.muted} />
          </View>
          {shown.length === 0 ? <Text style={styles.empty}>No student by that name.</Text> : null}
          {shown.map((student) => (
            <Pressable
              key={student.id}
              accessibilityRole="button"
              accessibilityLabel={student.name}
              accessibilityState={{ selected: student.id === chosenId }}
              onPress={() => {
                onChoose(student.id);
                setOpen(false);
                setQuery("");
              }}
              style={[styles.option, student.id === chosenId && styles.optionOn]}
            >
              <Portrait name={student.name} character={student.character ?? null} size={40} testID={`pick-portrait-${student.id}`} />
              <View style={styles.grow}>
                <Text numberOfLines={1} style={styles.optionName}>
                  {student.name}
                </Text>
                {student.email ? (
                  <Text numberOfLines={1} style={styles.optionSub}>
                    {student.email}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Book a session. `students` is the roster (GET /advisor/students);
 * `studentId` chooses one to start with (the student record does). Once
 * booked, `onBooked(entry)` gets the new session as the server answered it.
 */
export function BookSessionSheet({ visible, onClose, students = [], studentId = null, onBooked }) {
  const [chosenId, setChosenId] = useState(studentId);
  const [startsAt, setStartsAt] = useState(null);
  const [tags, setTags] = useState("");
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setChosenId(studentId);
    setStartsAt(null);
    setTags("");
    setError(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  async function book() {
    setError(null);
    if (chosenId == null || !startsAt) {
      setError(MISSING);
      return;
    }
    setSaving(true);
    try {
      const entry = await api.createAppointment({ studentId: chosenId, startsAt, tags });
      reset();
      onBooked(entry);
    } catch (failure) {
      setError(serverMessage(failure) ?? FALLBACK);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={close} title="Book a session">
      <View testID="book-session" style={styles.body}>
        <Text style={styles.lede}>Choose a student, a time and what it is about.</Text>
        <StudentPicker students={students} chosenId={chosenId} onChoose={setChosenId} />
        <DateField label="Date and time" mode="datetime" value={startsAt} onChange={setStartsAt} />
        <View>
          <Text style={styles.label}>Tags</Text>
          <TextInput
            accessibilityLabel="Tags"
            placeholder="First session, Resume review"
            placeholderTextColor={colors.muted2}
            value={tags}
            onChangeText={setTags}
            style={[styles.input, styles.value]}
          />
        </View>
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Book session"
          accessibilityState={{ disabled: saving }}
          disabled={saving}
          onPress={book}
          style={[styles.primary, saving && { opacity: 0.6 }]}
        >
          <Ionicons name="calendar-outline" size={18} color="#fff" />
          <Text style={styles.primaryText}>{saving ? "Booking…" : "Book session"}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 18 },
  lede: { fontSize: 15, lineHeight: 21, color: colors.muted },
  label: { fontSize: 15, fontWeight: "600", color: colors.ink, marginBottom: 6 },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  inputOpen: { borderColor: colors.ink, borderWidth: 1.5 },
  select: { flexDirection: "row", alignItems: "center", gap: 10 },
  value: { flex: 1, fontSize: 16, color: colors.ink },
  placeholder: { color: colors.muted2 },
  menu: {
    marginTop: 8,
    padding: 10,
    gap: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  search: { flexDirection: "row", alignItems: "center", gap: 10 },
  searchText: { flex: 1, minHeight: 44, fontSize: 16, color: colors.ink },
  empty: { fontSize: 14, color: colors.muted, padding: 8 },
  option: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12, padding: 8, borderRadius: radius },
  optionOn: { backgroundColor: colors.sidebar },
  grow: { flex: 1, minWidth: 0 },
  optionName: { fontSize: 16, fontWeight: "600", color: colors.ink },
  optionSub: { fontSize: 14, color: colors.muted },
  error: { fontSize: 14, color: colors.danger },
  primary: {
    minHeight: 44,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
  primaryText: { fontSize: 17, fontWeight: "600", color: "#fff" },
});
