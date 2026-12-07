import { StyleSheet, Text, View } from "react-native";
import { colors } from "../../theme";

/** A date range with its dash shown as the word to ("Jun 2026 – Aug 2026" reads "Jun 2026 to Aug 2026"). */
export const displayDates = (dates) => (dates ?? "").replace(/\s*[–—]\s*/g, " to ");

const TINTS = { education: "#d9ccf2", experience: "#bfddf3", project: "#f7c5cc", skill: "#bfe8cf" };
const CYCLE = ["#f6dcb4", "#d4e6a8", "#f3c9e4", "#c5d2f5"];

/* the tint of a section's marks: fixed for the usual sections, cycling through the rest */
function tintFor(title, index) {
  const key = Object.keys(TINTS).find((word) => title.toLowerCase().includes(word));
  return key ? TINTS[key] : CYCLE[index % CYCLE.length];
}

const initialsOf = (name) => {
  const parts = (name ?? "").split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
};

function Entry({ entry, tint }) {
  const dates = displayDates(entry.dates);
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.mark, { backgroundColor: tint }]}>
          <Text style={styles.markText}>{entry.mark}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>{entry.heading}</Text>
          {!!entry.role && <Text style={styles.role}>{entry.role}</Text>}
        </View>
      </View>
      {(!!entry.place || !!dates) && (
        <View style={styles.meta}>
          {!!entry.place && <Text style={styles.place}>{entry.place}</Text>}
          {!!dates && (
            <View style={styles.datesPill}>
              <Text style={styles.dates}>{dates}</Text>
            </View>
          )}
        </View>
      )}
      {entry.bullets.length > 0 && (
        <View style={styles.panel}>
          {entry.bullets.map((bullet, index) => (
            <View key={index} style={styles.bullet}>
              <View style={[styles.dot, { backgroundColor: tint }]} />
              <Text style={styles.bulletText}>
                {!!bullet.lead && <Text style={styles.lead}>{bullet.lead}</Text>}
                {bullet.rest}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** A resume read from a PDF: a header card, then for each section a black label with a rule and a white
 *  card per entry with its bullets in one soft panel. The phone's counterpart of the website's ResumeView. */
export function ResumeView({ resume }) {
  const { header, sections } = resume;
  return (
    <View>
      <View style={styles.top}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initialsOf(header.name)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={styles.name}>{header.name}</Text>
          {!!header.contactLine && <Text style={styles.contact}>{header.contactLine}</Text>}
        </View>
      </View>
      {sections.map((section, index) => {
        const tint = tintFor(section.title, index);
        return (
          <View key={`${section.title}-${index}`} style={styles.section}>
            <View style={styles.sectionHead}>
              <View style={styles.pill}>
                <Text accessibilityRole="header" style={styles.pillText}>{section.title}</Text>
              </View>
              <View style={styles.rule} />
            </View>
            <View style={{ gap: 14, marginTop: 14 }}>
              {section.entries.map((entry, entryIndex) => (
                <Entry key={`${entry.heading}-${entryIndex}`} entry={entry} tint={tint} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const shadow = { shadowColor: "#0f1011", shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 };

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: "#e6e6ef", backgroundColor: "#fff" },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#bfe8cf", alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 19, fontWeight: "800", color: colors.ink },
  name: { fontSize: 26, fontWeight: "700", color: colors.ink, fontFamily: "serif" },
  contact: { marginTop: 4, fontSize: 13, color: "#2a2a2a" },
  section: { marginTop: 30 },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, backgroundColor: colors.ink },
  pillText: { color: "#fff", fontSize: 12, fontWeight: "700", letterSpacing: 1.6, textTransform: "uppercase" },
  rule: { flex: 1, height: 2, borderRadius: 1, backgroundColor: "#dcd9d1" },
  card: { padding: 16, borderRadius: 20, borderWidth: 1, borderColor: "#e9e8ee", backgroundColor: "#fff", ...shadow },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  mark: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  markText: { fontSize: 13, fontWeight: "800", color: colors.ink },
  heading: { fontSize: 16, fontWeight: "700", color: colors.ink },
  role: { marginTop: 2, fontSize: 14, fontStyle: "italic", color: "#2a2a2a" },
  meta: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 10 },
  place: { fontSize: 12.5, fontWeight: "600", color: "#6b6b6b" },
  datesPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99, borderWidth: 1, borderColor: "#ebe9e3", backgroundColor: "#f4f3ef" },
  dates: { fontSize: 12.5, fontWeight: "700", color: colors.ink },
  panel: { marginTop: 12, gap: 8, padding: 12, borderRadius: 14, backgroundColor: "#f7f7f4" },
  bullet: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  bulletText: { flex: 1, fontSize: 14, lineHeight: 21, color: "#26282b" },
  lead: { fontWeight: "600", color: colors.ink },
});
