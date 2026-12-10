import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Portrait } from "../character/Portrait";
import { SunArt } from "../kit";
import { colors, radius, type } from "../../theme";

/* ══ The account sheet's shared parts ════════════════════
   The pastel header every view past the first page wears (S55, S56, S57,
   S60, A46), and the pieces the views share: a labelled fact, a section
   label, and the plain error a failed read shows. */

/** The pastel wash behind the sheet's headers, as the web's account panel. */
export const WASH = ["#e3f2ec", "#eeeaf7", "#fbe8ea"];

export const LOAD_ERROR = "Unable to load your account. Please try again.";

/** A view's header: the back pill to the first page, the small character, the
 *  person's name as an eyebrow and the view's heavy caps title (its period included). */
export function AccountHeader({ title, name, character, onBack }) {
  return (
    <LinearGradient colors={WASH} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
      <View style={styles.art}>
        <SunArt size={64} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Your account" onPress={onBack} style={styles.back}>
        <Ionicons name="arrow-back" size={18} color={colors.ink} />
        <Text style={styles.backText}>Your account</Text>
      </Pressable>
      <View style={styles.who}>
        <Portrait character={character} name={name} size={28} testID="account-header-portrait" />
        <View style={{ flex: 1 }}>
          <Text testID="account-header-name" style={styles.name}>
            {name}
          </Text>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        </View>
      </View>
    </LinearGradient>
  );
}

/** A section's caps label, with an optional node at its right. */
export function SectionLabel({ children, right }) {
  return (
    <View style={styles.labelRow}>
      <Text style={styles.label}>{children}</Text>
      {right ?? null}
    </View>
  );
}

/** One labelled fact on a hairline row, read out as "Label: value". */
export function Fact({ label, value, testID }) {
  return (
    <View testID={testID ?? `fact-${label}`} accessible accessibilityLabel={`${label}: ${value}`} style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

/** What a section shows when its read fails, with a way to try again. */
export function SectionError({ onRetry }) {
  return (
    <View testID="account-error" style={styles.error}>
      <Text style={styles.errorText}>{LOAD_ERROR}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={onRetry} style={styles.retry}>
        <Text style={styles.retryText}>Try again</Text>
      </Pressable>
    </View>
  );
}

/** What a section shows while it reads. */
export function SectionLoading({ children }) {
  return <Text style={styles.loading}>{children}</Text>;
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20, borderBottomWidth: 2, borderBottomColor: colors.ink },
  art: { position: "absolute", top: 4, right: 64 },
  back: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  backText: { fontSize: 15, fontWeight: "500", color: colors.ink },
  who: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 18, paddingRight: 8 },
  name: { ...type.eyebrow },
  title: { ...type.hero, fontSize: 34, lineHeight: 36, letterSpacing: -1.4, marginTop: 2 },
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 24, marginBottom: 6 },
  label: { ...type.eyebrow },
  fact: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  factLabel: { ...type.eyebrow, width: 116 },
  factValue: { flex: 1, fontSize: 15, lineHeight: 20, color: colors.ink },
  error: { paddingVertical: 12, gap: 10 },
  errorText: { fontSize: 14, lineHeight: 20, color: colors.danger },
  retry: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 18,
    justifyContent: "center",
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  retryText: { fontSize: 15, fontWeight: "600", color: colors.ink },
  loading: { fontSize: 14, color: colors.muted, paddingVertical: 12 },
});
