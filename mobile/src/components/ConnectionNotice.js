import { useEffect, useSyncExternalStore } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  FIRST_PROBE_MS,
  PROBE_EVERY_MS,
  getConnectionStatus,
  probeConnection,
  subscribeConnectionStatus,
} from "../lib/connection";
import { colors } from "../theme";

/** A small notice pinned to the top of every screen: the server is waking
 *  from sleep, or cannot be reached. Nothing while the connection is live
 *  and quick. It checks on the server a little after launch and then every
 *  half minute, so it also clears itself when the server comes back. */
export function ConnectionNotice() {
  const { live, waking } = useSyncExternalStore(subscribeConnectionStatus, getConnectionStatus);

  useEffect(() => {
    let timer;
    const next = (wait) => {
      timer = setTimeout(async () => {
        await probeConnection();
        next(PROBE_EVERY_MS);
      }, wait);
    };
    next(FIRST_PROBE_MS);
    return () => clearTimeout(timer);
  }, []);

  if (live && !waking) return null;

  return (
    <SafeAreaView edges={["top"]} style={styles.wrap}>
      <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.pill}>
        {waking && <ActivityIndicator size="small" color={colors.brass} />}
        <Text style={styles.text}>
          {waking
            ? "Starting the server. After a quiet spell this can take up to three minutes, and the app will carry on by itself."
            : "The server could not be reached. Check your connection, then try again."}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { pointerEvents: "none", position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", paddingHorizontal: 16 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
  },
  text: { flexShrink: 1, fontSize: 12.5, lineHeight: 17, color: colors.ink2 },
});
