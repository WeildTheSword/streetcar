import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";

/* the website's demo accounts (frontend LoginPage.jsx, DEMO.md) */
export const DEMO_ACCOUNTS = [
  { role: "STUDENT", label: "Student", name: "Morgan A. Thibodaux", detail: "Finance + CS · Junior", email: "morgan@tulane.edu", password: "streetcar" },
  { role: "ADVISOR", label: "Advisor", name: "Bill Hudlow", detail: "Freeman · Career Consultant", email: "bill.hudlow@tulane.edu", password: "streetcar" },
  { role: "ALUMNI", label: "Alumni", name: "Sarah Kim", detail: "Freeman '16 · Goldman IBD", email: "sarah.kim@alumni.tulane.edu", password: "streetcar" },
];

/** One-tap demo accounts for the log-in form: a tap fills the email and the
 *  password, and nothing more; the person still presses Log in. */
export function DemoAccounts({ onPick, disabled }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>DEMO ACCOUNT</Text>
      {DEMO_ACCOUNTS.map((account) => (
        <Pressable
          key={account.email}
          accessibilityRole="button"
          accessibilityLabel={`Fill in the ${account.label} demo account, ${account.name}`}
          disabled={disabled}
          onPress={() => onPick(account)}
          style={styles.row}
        >
          <Text style={styles.badge}>{account.label}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{account.name}</Text>
            <Text style={styles.detail} numberOfLines={1}>{account.detail}</Text>
          </View>
        </Pressable>
      ))}
      <Text style={styles.hint}>Password is streetcar.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 16, gap: 8 },
  heading: { fontSize: 11, fontWeight: "600", letterSpacing: 1.2, color: colors.muted2 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surface },
  badge: { overflow: "hidden", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: "#f6efdc", fontSize: 11, fontWeight: "600", color: colors.brass },
  name: { fontSize: 14, fontWeight: "600", color: colors.ink },
  detail: { fontSize: 12, color: colors.muted },
  hint: { fontSize: 12, color: colors.muted2 },
});
