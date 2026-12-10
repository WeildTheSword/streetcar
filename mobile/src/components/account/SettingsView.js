import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { API_URL } from "../../lib/api";
import { Fact, SectionLabel } from "./AccountHeader";
import { ROLE_LABEL, SIGN_IN_LABEL } from "./ProfileView";
import { colors } from "../../theme";

/** The host of a server address ("streetcar-backend.onrender.com"), or the address itself. */
export function hostOf(url) {
  const match = /^[a-z][a-z0-9+.-]*:\/\/([^/?#:]+)/i.exec(url ?? "");
  return match ? match[1] : url || "Not set";
}

/**
 * Settings (S60), the phone's own: THIS PHONE, the server it is connected to,
 * how they signed in (when the session knows) and their role; GUIDE, Show the
 * tour again. No Transcript access row: there is no such switch (Decision 3).
 */
export function SettingsView({ session, onTour }) {
  const method = SIGN_IN_LABEL[session.signInMethod];
  return (
    <View style={{ gap: 22 }}>
      <View>
        <SectionLabel>THIS PHONE</SectionLabel>
        <Fact label="Connected to" value={hostOf(API_URL)} />
        {method ? <Fact label="Signed in with" value={method} /> : null}
        <Fact label="Role" value={ROLE_LABEL[session.role] ?? session.role} />
      </View>
      <View>
        <SectionLabel>GUIDE</SectionLabel>
        <Pressable accessibilityRole="button" accessibilityLabel="Show the tour again" onPress={onTour} style={styles.row}>
          <Ionicons name="compass-outline" size={22} color={colors.ink} />
          <Text style={styles.rowText}>Show the tour again</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted2} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  rowText: { flex: 1, fontSize: 16, color: colors.ink },
});
