import { StyleSheet, Text, View } from "react-native";
import { BackButton } from "../BackButton";
import { Body, Card, Eyebrow, Title } from "../ui";
import { colors } from "../../theme";
import { formatCountdown } from "../../lib/countdown";

/* Small pieces the advisor pages share, after frontend/src/components/PagePanel.jsx. */

/** A hidden page's top: a back link, the title and its one-line lede. */
export function PageHead({ title, lede }) {
  return (
    <View style={{ gap: 6 }}>
      <BackButton />
      <Title>{title}</Title>
      {lede ? <Body muted>{lede}</Body> : null}
    </View>
  );
}

/** A round badge with initials; `small` for a one-line row. */
export function Initials({ children, small = false }) {
  return (
    <View style={[styles.avatar, small && styles.avatarSmall]}>
      <Text style={[styles.avatarText, small && styles.avatarTextSmall]}>{children}</Text>
    </View>
  );
}

/** How long until a session starts ("in 42 min", "Now", "Done"), or nothing without a start. */
export function Countdown({ start, now, style, testID }) {
  const label = formatCountdown(start, now);
  if (!label) return null;
  const tone = label === "Now" ? styles.countdownNow : label === "Done" ? styles.countdownDone : null;
  return (
    <Text testID={testID} style={[styles.countdown, tone, style]}>
      {label}
    </Text>
  );
}


/** A small label chip, for tags and statuses. */
export function Pill({ children, tone = "muted" }) {
  const t = TONES[tone] ?? TONES.muted;
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Text style={[styles.pillText, { color: t.fg }]}>{children}</Text>
    </View>
  );
}

const TONES = {
  muted: { bg: colors.hairline, fg: colors.muted },
  sky: { bg: "#e0f0fb", fg: "#17608f" },
  amber: { bg: "#fdf0d5", fg: "#8a5a00" },
  mint: { bg: "#dcf5ea", fg: "#0b7a55" },
  rose: { bg: "#fde4e1", fg: colors.danger },
  violet: { bg: "#ece6fa", fg: "#5b3fa8" },
};

/** A number with its label, in a card. */
export function StatTile({ label, value, hint }) {
  return (
    <Card style={styles.tile}>
      <Eyebrow>{label}</Eyebrow>
      <Text style={styles.stat}>{value}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </Card>
  );
}

/** A card with a small heading and, at its right, a count. */
export function Panel({ title, meta, children }) {
  return (
    <Card>
      <View style={styles.panelHead}>
        <Eyebrow style={{ marginBottom: 0 }}>{title}</Eyebrow>
        {meta ? <Text style={styles.hint}>{meta}</Text> : null}
      </View>
      <View style={{ marginTop: 8 }}>{children}</View>
    </Card>
  );
}

/** One bar of a bar list: label, value, and a track filled in proportion to `max`. */
export function BarRow({ label, value, max, detail, highlight }) {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <View style={{ paddingVertical: 6 }} accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.barTop}>
        <Text style={[styles.itemTitle, { flex: 1 }]}>{label}</Text>
        <Text style={styles.itemTitle}>{value}</Text>
      </View>
      <View style={styles.track}>
        <View
          testID="bar-fill"
          style={[styles.fill, { width: `${share * 100}%`, backgroundColor: highlight ? colors.burgundy : colors.ink }]}
        />
      </View>
      {detail ? <Text style={styles.hint}>{detail}</Text> : null}
    </View>
  );
}

/** The line shown in place of an empty list. */
export function Empty({ children }) {
  return <Body muted>{children}</Body>;
}

export const text = StyleSheet.create({
  itemTitle: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  sub: { fontSize: 12.5, color: colors.muted },
  meta: { fontSize: 11.5, color: colors.muted2, marginTop: 2 },
});

const styles = StyleSheet.create({
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#d7d2c8", alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 12, fontWeight: "700", color: "#3d3a35" },
  avatarSmall: { width: 26, height: 26, borderRadius: 13 },
  avatarTextSmall: { fontSize: 10 },
  countdown: { fontSize: 12, fontWeight: "600", color: colors.muted, fontVariant: ["tabular-nums"] },
  countdownNow: { color: colors.green },
  countdownDone: { color: colors.muted2, fontWeight: "500" },
  pill: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, alignSelf: "flex-start" },
  pillText: { fontSize: 11 },
  tile: { flexGrow: 1, flexBasis: "45%" },
  stat: { fontSize: 26, fontWeight: "700", color: colors.ink },
  hint: { fontSize: 11.5, color: colors.muted2 },
  panelHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: "600", color: colors.ink },
  barTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.hairline, marginVertical: 4, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
});
