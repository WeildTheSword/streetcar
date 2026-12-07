import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Body, Card, Eyebrow, styles as ui } from "../ui";
import { colons } from "../../lib/prose";
import { colors } from "../../theme";

/** The highlighted card for the next session with the navigator, as the website's AdvisingMeetingCard. */
export function AdvisingMeetingCard() {
  return (
    <Card style={styles.meeting}>
      <Eyebrow>Your next advising meeting</Eyebrow>
      <View style={[ui.row, { marginTop: 4 }]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>BH</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>Bill Hudlow</Text>
          <Text style={styles.sub}>Freeman Career Consultant · Your navigator</Text>
        </View>
      </View>
      <View style={ui.divider} />
      <Body style={{ fontSize: 13 }}>
        <Text style={styles.name}>Today · 11:30</Text> · Goldring-Woldenberg 340. Pre-brief auto-loaded; bring questions on Goldman Round 2.
      </Body>
    </Card>
  );
}

/** What the student has raised ahead of the meeting. */
export function ConcernsCard({ concerns }) {
  return (
    <Card>
      <Eyebrow>What is on your mind</Eyebrow>
      {concerns.map((c, i) => (
        <View key={c.title} style={i > 0 && { marginTop: 8 }}>
          <Body style={{ fontSize: 13 }}>
            <Text style={styles.name}>{colons(c.title)}.</Text> {colons(c.detail)}
          </Body>
        </View>
      ))}
    </Card>
  );
}

/** The numbered plays recommended for this student. */
export function StrategiesCard({ strategies }) {
  return (
    <Card>
      <Eyebrow>Strategies for me</Eyebrow>
      {strategies.map((s, i) => (
        <View key={s.number}>
          {i > 0 && <View style={ui.divider} />}
          <View style={ui.row}>
            <Text style={styles.number}>{s.number}</Text>
            <Text style={[styles.name, { flex: 1, fontWeight: "500" }]}>{colons(s.text)}</Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

const CHIP = { reply: "#047857", draft: "#6d28d9", warm: "#be123c", sent: colors.muted };

/** The open alumni threads, most recent first. */
export function AlumniConversationsCard({ conversations }) {
  return (
    <Card>
      <Eyebrow>Alumni conversations</Eyebrow>
      {conversations.map((c, i) => (
        <View key={c.name}>
          {i > 0 && <View style={ui.divider} />}
          <View style={ui.row}>
            <View style={[styles.avatar, { backgroundColor: "#d7d2c8" }]}>
              <Text style={[styles.avatarText, { color: "#3d3a35" }]}>{c.initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{c.name}</Text>
              <Text style={styles.sub}>{c.role}</Text>
            </View>
            <Text style={styles.sub}>{c.time}</Text>
            {c.unread && <View accessibilityLabel="Unread" style={styles.dot} />}
          </View>
          <Body muted style={{ fontSize: 13, marginTop: 4 }} numberOfLines={2}>
            {c.prefix ? `${c.prefix} ` : ""}
            {colons(c.snippet)}
          </Body>
          <Text style={[styles.sub, { marginTop: 4 }]}>
            <Text style={{ color: CHIP[c.status] ?? colors.muted, fontWeight: "600" }}>{c.statusLabel}</Text>
            {c.meta ? ` · ${colons(c.meta)}` : ""}
          </Text>
        </View>
      ))}
    </Card>
  );
}

const MORE = [
  { path: "/student-records/alumni", label: "Alumni", count: "alumni" },
  { path: "/student-records/applications", label: "Applications", count: "applications" },
  { path: "/student-records/resume", label: "Resume" },
  { path: "/student-records/appointments", label: "Appointments", count: "appointments" },
];

/** Rows to the four student pages that have no tab. `counts` is GET /me/summary, or null while it is not there. */
export function MoreCard({ counts }) {
  return (
    <Card>
      <Eyebrow>More</Eyebrow>
      {MORE.map((m, i) => (
        <View key={m.path}>
          {i > 0 && <View style={ui.divider} />}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={m.label}
            onPress={() => router.push(m.path)}
            style={[ui.row, { minHeight: 32 }]}
          >
            <Text style={[styles.name, { flex: 1, fontSize: 15 }]}>{m.label}</Text>
            {m.count && counts ? <Text style={styles.sub}>{counts[m.count]}</Text> : null}
            <Text style={styles.sub}>›</Text>
          </Pressable>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  meeting: { backgroundColor: "#fdf8e8", borderColor: "#f3e7c4" },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#3d3a35", alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 12, fontWeight: "600", color: "#f4efe2" },
  name: { fontSize: 14, fontWeight: "600", color: colors.ink },
  sub: { fontSize: 11.5, color: colors.muted2 },
  number: { width: 26, fontSize: 11, fontWeight: "500", color: colors.muted2 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.burgundy },
});
