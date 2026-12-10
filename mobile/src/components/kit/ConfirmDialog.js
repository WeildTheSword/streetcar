import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../../theme";
import { useStill } from "./Sheet";

/**
 * A centred question with two full-width answers stacked: `confirmLabel`
 * above `cancelLabel`. `destructive` colours the confirm button as danger.
 * Android back counts as Cancel.
 */
export function ConfirmDialog({ visible, title, body, confirmLabel, cancelLabel, destructive = false, onConfirm, onCancel }) {
  const still = useStill();
  return (
    <Modal visible={visible} transparent animationType={still ? "none" : "fade"} onRequestClose={onCancel}>
      <View style={styles.scrim}>
        <View accessibilityViewIsModal style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {body ? <Text style={styles.body}>{body}</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={confirmLabel}
            onPress={onConfirm}
            style={[styles.button, destructive ? styles.danger : styles.primary]}
          >
            <Text style={styles.buttonText}>{confirmLabel}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={cancelLabel}
            onPress={onCancel}
            style={[styles.button, styles.secondary]}
          >
            <Text style={[styles.buttonText, { color: colors.ink }]}>{cancelLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "rgba(15,16,17,0.35)" },
  card: { width: "100%", maxWidth: 360, padding: 20, borderRadius: 16, backgroundColor: colors.surface },
  title: { fontSize: 18, fontWeight: "700", color: colors.ink },
  body: { marginTop: 8, fontSize: 15, lineHeight: 21, color: colors.muted },
  button: { minHeight: 44, marginTop: 10, borderRadius: radius, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  primary: { backgroundColor: colors.ink },
  danger: { backgroundColor: colors.danger },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hairlineStrong },
  buttonText: { fontSize: 15, fontWeight: "600", color: "#fff" },
});
