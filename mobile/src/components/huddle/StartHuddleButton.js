import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { api } from "../../lib/api";
import { useSession } from "../../lib/session";
import { useHuddleState } from "../../lib/useHuddle";
import { colors } from "../../theme";

const FALLBACK = "Could not start the huddle. Please try again.";

/* the server's own words, or none: a network failure or a bare status says nothing to show */
const serverMessage = (error) =>
  error?.status > 0 && error.message && !/^Request failed \(\d+\)\.$/.test(error.message) ? error.message : null;

/**
 * Starts a huddle now with one student or alum (SCRUM-215, A17), shows it pinned at
 * once and hands it to `onStarted`. The other person sees it and joins only if they
 * choose to. Only an advisor gets the button; the backend refuses anyone else (403).
 * `size="icon"` is the icon alone, 44 pt, still named for screen readers.
 */
export function StartHuddleButton({ userId, onStarted, size = "default" }) {
  const { session } = useSession();
  const { adopt } = useHuddleState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (session?.role !== "ADVISOR") return null;
  const iconOnly = size === "icon";

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const huddle = await api.startHuddle(userId);
      adopt(huddle);
      onStarted?.(huddle);
    } catch (failure) {
      setError(serverMessage(failure) ?? FALLBACK);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={iconOnly ? styles.iconWrap : styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Start huddle"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={() => void start()}
        style={({ pressed }) => [styles.button, iconOnly ? styles.icon : null, busy ? styles.busy : null, pressed && styles.pressed]}
      >
        <Ionicons name="videocam-outline" size={18} color={colors.ink} />
        {iconOnly ? null : <Text style={styles.label}>Start huddle</Text>}
      </Pressable>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: "stretch", gap: 6 },
  iconWrap: { alignItems: "center", gap: 4 },
  button: {
    minWidth: 44,
    minHeight: 44,
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  icon: { width: 44, paddingHorizontal: 0, borderRadius: 22 },
  busy: { opacity: 0.6 },
  label: { fontSize: 15, fontWeight: "600", color: colors.ink },
  error: { fontSize: 12.5, lineHeight: 17, color: colors.rose },
  pressed: { transform: [{ scale: 0.98 }] },
});
