import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Sheet } from "../kit";
import { CURRENT_TERM, termMeta, updatePastCoursesHref } from "../../lib/terms";
import { colors } from "../../theme";

/* the tag beside each term: Planning for next term, Now for this one, Taken for the record's */
const KIND = {
  planning: { label: "PLANNING", color: colors.rose, backgroundColor: "#fde8ee" },
  now: { label: "NOW", color: "#047857", backgroundColor: "#dcf5ea" },
  past: { label: "TAKEN", color: colors.muted, backgroundColor: "#efeee9" },
};

const GROUPS = [
  ["planning", "Upcoming"],
  ["now", "Current"],
  ["past", "Past"],
];

/** The kind's tag, PLANNING, NOW or TAKEN. */
export function KindTag({ kind }) {
  const { label, color, backgroundColor } = KIND[kind] ?? KIND.past;
  return <Text style={[styles.tag, { color, backgroundColor }]}>{label}</Text>;
}

/** A note the record gives a past term (In progress, Transfer). */
function NoteTag({ children }) {
  return <Text style={styles.note}>{children}</Text>;
}

/** One term in the sheet: a tick when chosen, its name, its tags and what the record says of it. */
function TermOption({ term, chosen, record, planned, onChoose }) {
  const { meta, tags } = termMeta(term, record, planned);
  const label = [term.name, KIND[term.kind]?.label, ...tags, meta].filter(Boolean).join(", ");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: chosen }}
      onPress={() => onChoose(term.code)}
      style={[styles.option, chosen && styles.optionChosen]}
    >
      <View style={styles.tick}>
        {chosen ? <Ionicons testID="semester-tick" name="checkmark" size={20} color={colors.ink} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.optionHead}>
          <Text style={styles.optionName}>{term.name}</Text>
          <KindTag kind={term.kind} />
          {tags.map((tag) => (
            <NoteTag key={tag}>{tag}</NoteTag>
          ))}
        </View>
        <Text style={styles.meta}>{meta}</Text>
      </View>
    </Pressable>
  );
}

/**
 * The semester picker on Courses (S28, S29): SEMESTER and the chosen term with
 * its tag; pressed, a bottom sheet lists every term grouped Upcoming, Current
 * and Past, each with what the record says of it. `onChoose(code)` gets the
 * term picked, and the sheet closes.
 */
export function SemesterSheet({ term, terms, record = [], planned = [], onChoose }) {
  const [open, setOpen] = useState(false);
  /* a term the address names before the record has listed it still shows as chosen */
  const offered = terms.some((listed) => listed.code === term.code) ? terms : [...terms, term];

  const choose = (code) => {
    setOpen(false);
    onChoose(code);
  };

  return (
    <View>
      <Text style={styles.eyebrow}>Semester</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Semester: ${term.name}, ${KIND[term.kind]?.label ?? ""}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={styles.trigger}
      >
        <Text style={styles.triggerName}>{term.name}</Text>
        <KindTag kind={term.kind} />
        <Ionicons name="chevron-down" size={18} color={colors.muted} style={{ marginLeft: "auto" }} />
      </Pressable>

      <Sheet visible={open} onClose={() => setOpen(false)} title="Semester" height="auto">
        <View testID="semester-sheet">
          {GROUPS.map(([kind, label]) => {
            const members = offered.filter((listed) => listed.kind === kind);
            return (
              <View key={kind} style={styles.group}>
                <Text style={styles.eyebrow}>{label}</Text>
                {kind === "past" && members.length === 0 ? (
                  <View style={styles.none}>
                    <Text style={styles.meta}>No past terms on file.</Text>
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel="Update past courses"
                      onPress={() => {
                        setOpen(false);
                        router.push(updatePastCoursesHref(CURRENT_TERM.code));
                      }}
                      style={styles.noneLink}
                    >
                      <Text style={styles.link}>Update past courses</Text>
                    </Pressable>
                  </View>
                ) : null}
                {members.map((listed) => (
                  <TermOption
                    key={listed.code}
                    term={listed}
                    chosen={listed.code === term.code}
                    record={record}
                    planned={planned}
                    onChoose={choose}
                  />
                ))}
              </View>
            );
          })}
          <View style={styles.foot}>
            <Ionicons name="heart-outline" size={16} color={colors.muted} />
            <Text style={styles.footText}>Hearts show only on terms you have not taken.</Text>
          </View>
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted2,
    marginBottom: 8,
  },
  trigger: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  triggerName: { fontSize: 17, fontWeight: "700", color: colors.ink },
  tag: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
  },
  note: {
    fontSize: 12,
    fontWeight: "600",
    color: "#92400e",
    backgroundColor: "#fdf0c8",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
  },
  group: { marginTop: 12 },
  option: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  optionChosen: { backgroundColor: colors.sidebar },
  tick: { width: 24, alignItems: "center" },
  optionHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  optionName: { fontSize: 17, fontWeight: "700", color: colors.ink },
  meta: { fontSize: 14, color: colors.muted, marginTop: 3, fontVariant: ["tabular-nums"] },
  none: { paddingHorizontal: 8 },
  noneLink: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { fontSize: 14, fontWeight: "600", color: colors.burgundy },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  footText: { flex: 1, fontSize: 14, color: colors.muted },
});
