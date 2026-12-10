import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { AlumniIcon } from "../character/AlumniIcon";
import { colors } from "../../theme";

/* where an intro is drafted and every alum is listed: the Alumni Center inside Messages */
export const ALUMNI_IN_MESSAGES = "/advisor/messages?filter=alumni";

/**
 * Recent alumni role changes matched against open student tracks (A10): the
 * web's radar table as one card per alum, with Draft intro where the alum
 * matches a student. `rows` are the dashboard's alumniRadar.
 */
export function AlumniRadarCards({ rows }) {
  if (rows.length === 0) return <Text style={styles.empty}>No recent role changes yet.</Text>;
  return rows.map((row, i) => (
    <View key={row.name} testID="radar-card" style={[styles.card, i > 0 && styles.divided]}>
      <AlumniIcon name={row.name} character={row.character} size={48} />
      <View style={styles.body}>
        <Text style={styles.name}>{row.name}</Text>
        <Text style={styles.line}>{row.newRole}</Text>
        <Text style={styles.line}>{[row.school, row.city].filter(Boolean).join(" · ")}</Text>
        <View style={styles.foot}>
          <View style={styles.match}>
            {row.matches > 0 ? <View style={styles.dot} /> : null}
            <Text style={[styles.matchText, row.matches > 0 && { color: colors.ink2 }]}>{row.matchLabel}</Text>
          </View>
          {row.matches > 0 ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Draft intro to ${row.name}`}
              onPress={() => router.push(ALUMNI_IN_MESSAGES)}
              hitSlop={8}
              style={styles.link}
            >
              <Text style={styles.linkText}>Draft intro</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  ));
}

const styles = StyleSheet.create({
  empty: { fontSize: 14, color: colors.muted },
  card: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12 },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
  body: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontSize: 17, fontWeight: "700", color: colors.ink },
  line: { fontSize: 14, lineHeight: 19, color: colors.muted },
  foot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 2 },
  match: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green },
  matchText: { fontSize: 14, color: colors.muted2 },
  link: { minHeight: 44, justifyContent: "center" },
  linkText: { fontSize: 15, fontWeight: "700", color: colors.burgundy },
});
