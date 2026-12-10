import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Portrait } from "../character/Portrait";
import { SunArt } from "../kit";
import { WASH } from "./AccountHeader";
import { colors, type } from "../../theme";

/* the big character tile: 140 wide and 160 tall (1.14 times), so the whole head stays in (Portrait) */
const TILE = { width: 140, height: 160 };

/* the rows each role has past the first page, in order (S54, A45) */
const ROWS = {
  STUDENT: [
    { key: "profile", icon: "person-outline", label: "Profile", subline: "Name, email, class year, goal" },
    { key: "record", icon: "ticket-outline", label: "Your record", subline: "Your ticket, major, GPA, match, onboarding answers" },
    { key: "academic", icon: "list-outline", label: "Academic profile", subline: "Your submitted profiles: add, edit" },
    { key: "settings", icon: "settings-outline", label: "Settings", subline: "This phone: server, sign-in, tour" },
  ],
  ADVISOR: [
    { key: "profile", icon: "person-outline", label: "Profile", subline: "Name, email, role" },
    { key: "sessions", icon: "calendar-outline", label: "Your sessions", subline: "Every session you have booked" },
    { key: "settings", icon: "settings-outline", label: "Settings", subline: "This phone: server, sign-in, tour" },
  ],
};

/** "Finance + CS, Junior" for a student; an advisor's subtitle as it is, as the web's account panel. */
function aboutLine(role, subtitle) {
  if (!subtitle) return "";
  return role === "STUDENT" ? subtitle.split(" · ").join(", ") : subtitle;
}

function Row({ row, onPress }) {
  return (
    <Pressable
      testID={`account-row-${row.key}`}
      accessibilityRole="button"
      accessibilityLabel={`${row.label}, ${row.subline}`}
      onPress={onPress}
      style={styles.row}
    >
      <View style={styles.rowIcon}>
        <Ionicons name={row.icon} size={20} color={colors.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{row.label}</Text>
        <Text style={styles.rowSub}>{row.subline}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted2} />
    </Pressable>
  );
}

function Action({ icon, label, onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.action}>
      <Ionicons name={icon} size={18} color={colors.ink} />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

/**
 * The sheet's first page (S54, A45): the big character, YOUR ACCOUNT, the
 * name in heavy caps, the line about them with their email (once `email` has
 * loaded), Change character and Show the tour again, then a row for each view
 * the role has. `onOpen(key)` opens a row's view.
 */
export function AccountHome({ session, character, email, onOpen, onChangeCharacter, onTour }) {
  const role = session.role;
  const about = aboutLine(role, session.subtitle);
  return (
    <>
      <LinearGradient colors={WASH} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
        <View style={styles.art}>
          <SunArt size={72} />
        </View>
        <View style={styles.tile}>
          <Portrait
            shape="bust"
            character={character}
            name={session.displayName}
            size={TILE.width}
            height={TILE.height}
            testID="account-tile"
          />
        </View>
        <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
        <Text accessibilityRole="header" style={styles.name}>
          {`${session.displayName}.`}
        </Text>
        <Text testID="account-line" style={styles.line}>
          {about}
          {about && email ? " · " : null}
          {email ? <Text>{email}</Text> : null}
        </Text>
        <View style={styles.actions}>
          <Action icon="shuffle" label="Change character" onPress={onChangeCharacter} />
          <Action icon="compass-outline" label="Show the tour again" onPress={onTour} />
        </View>
      </LinearGradient>
      <View accessibilityLabel="Your account">
        {(ROWS[role] ?? []).map((row) => (
          <Row key={row.key} row={row} onPress={() => onOpen(row.key)} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20, borderBottomWidth: 2, borderBottomColor: colors.ink },
  art: { position: "absolute", top: 8, right: 64 },
  tile: { alignSelf: "flex-start", borderWidth: 2, borderColor: colors.ink, borderRadius: 14, overflow: "hidden", backgroundColor: "#bfddf3" },
  eyebrow: { ...type.eyebrow, marginTop: 18 },
  name: { ...type.hero, fontSize: 40, lineHeight: 40, letterSpacing: -1.8, marginTop: 6 },
  line: { marginTop: 8, fontSize: 15, lineHeight: 21, color: colors.ink2 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  actionText: { fontSize: 15, fontWeight: "500", color: colors.ink },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 44,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairline,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  rowLabel: { fontSize: 17, fontWeight: "600", color: colors.ink },
  rowSub: { marginTop: 2, fontSize: 14, lineHeight: 19, color: colors.muted },
});
