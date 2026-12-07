import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Body, Card, Eyebrow, styles as ui } from "../ui";
import { colons } from "../../lib/prose";
import { colors } from "../../theme";

/** A small burgundy text action, as the website's inline links. */
export function TextLink({ title, onPress, style }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} hitSlop={8} onPress={onPress} style={style}>
      <Text style={styles.link}>{title}</Text>
    </Pressable>
  );
}

/** A small outlined or filled action for the portal's head. */
function HeadButton({ title, icon, dark, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={[styles.headButton, dark && styles.headButtonDark]}
    >
      <Ionicons name={icon} size={14} color={dark ? "#fff" : colors.ink} />
      <Text style={[styles.headButtonText, dark && { color: "#fff" }]}>{title}</Text>
    </Pressable>
  );
}

/* the website's PathHeader carries this line as it is; it is the demo's date, not today's */
export const GRADUATION_LINE = "November 18 · 26 weeks to graduation";

/** The portal's head, as the website's PathHeader: the weeks to graduation, the welcome,
 *  and the shortcuts to log a move, book with Bill and see the fingerprint. */
export function PortalHeader({ firstName, figure = null }) {
  return (
    <View testID="portal-header" style={{ gap: 8 }}>
      <Eyebrow style={{ marginBottom: 0 }}>{GRADUATION_LINE}</Eyebrow>
      {/* the student's character, when there is one, beside the greeting */}
      <View style={[ui.row, { gap: 10 }]}>
        {figure}
        <Body muted>Welcome back, {firstName}.</Body>
      </View>
      <View style={[ui.row, { gap: 8, flexWrap: "wrap" }]}>
        <HeadButton title="Log a move" icon="add" onPress={() => router.push("/student-records/applications")} />
        <HeadButton title="Book with Bill" icon="calendar-outline" dark onPress={() => router.push("/student-records/appointments")} />
        <TextLink title="View fingerprint" onPress={() => router.push("/student-records/fingerprint")} style={{ marginLeft: "auto" }} />
      </View>
    </View>
  );
}

/** Every one of the student's target firms, favourites highlighted and starred, as the website's TopFirmsCard. */
export function TopFirmsCard({ firms }) {
  return (
    <Card>
      <Eyebrow>My top firms</Eyebrow>
      <View style={{ gap: 8 }}>
        {firms.map((f) => (
          <View key={f.name} testID="top-firm" style={[styles.firm, f.favorite && styles.firmFavourite]}>
            <View style={styles.mark}>
              <Text style={styles.markText}>{f.mark}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{f.name}</Text>
              {f.subtitle ? <Text style={[styles.sub, { marginTop: 2 }]}>{colons(f.subtitle)}</Text> : null}
            </View>
            <Ionicons
              testID={f.favorite ? "firm-star-on" : "firm-star-off"}
              accessibilityLabel={f.favorite ? "Favourite" : "Not a favourite"}
              name={f.favorite ? "star" : "star-outline"}
              size={15}
              color={f.favorite ? "#d9a441" : colors.hairlineStrong}
            />
          </View>
        ))}
      </View>
      <TextLink
        title="Refine your target list"
        onPress={() => router.push("/student-records/applications")}
        style={{ marginTop: 12, alignSelf: "flex-start" }}
      />
    </Card>
  );
}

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
      <View style={[ui.row, { marginBottom: 6 }]}>
        <Eyebrow style={{ flex: 1, marginBottom: 0 }}>Alumni conversations</Eyebrow>
        <TextLink title="Inbox" onPress={() => router.push("/student-records/alumni")} />
      </View>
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
  { path: "/student-records/fingerprint", label: "Fingerprint" },
  { path: "/student-records/alumni", label: "Alumni", count: "alumni" },
  { path: "/student-records/applications", label: "Applications", count: "applications" },
  { path: "/student-records/resume", label: "Resume" },
  { path: "/student-records/appointments", label: "Appointments", count: "appointments" },
];

/** Rows to the five student pages that have no tab. `counts` is GET /me/summary, or null while it is not there. */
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
  link: { fontSize: 13, fontWeight: "600", color: colors.burgundy },
  headButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  headButtonDark: { backgroundColor: colors.ink, borderColor: colors.ink },
  headButtonText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  firm: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  firmFavourite: { backgroundColor: "#fdf8e8", borderColor: "#f3e7c4" },
  mark: { width: 32, height: 32, borderRadius: 7, backgroundColor: "#0b2340", alignItems: "center", justifyContent: "center" },
  markText: { fontSize: 11, fontWeight: "700", letterSpacing: 0.2, color: "#fff" },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.burgundy },
});
