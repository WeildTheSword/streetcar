import { Redirect, router, useIsFocused } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StreetcarWake } from "../components/StreetcarWake";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/**
 * The first screen a signed-out user sees: the streetcar riding its line,
 * one line of welcome, and the whole screen as the way on to sign-in.
 */
export default function Welcome() {
  const { session } = useSession();
  /* under sign-in this screen stays mounted: the streetcar rests there */
  const focused = useIsFocused();
  if (session) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.page}>
      <Pressable
        style={styles.press}
        onPress={() => router.push("/sign-in")}
        accessibilityRole="button"
        accessibilityLabel="Continue to sign in"
      >
        <View style={styles.middle}>
          <StreetcarWake ringOnPress={false} paused={!focused} />
          <Text style={styles.title}>Welcome to Streetcar</Text>
        </View>
        <Text style={styles.hint}>Tap to continue</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  press: { flex: 1, paddingHorizontal: 24, paddingBottom: 40 },
  middle: { flex: 1, justifyContent: "center" },
  title: {
    marginTop: 28,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.5,
    color: colors.ink,
    textAlign: "center",
  },
  hint: { fontSize: 13, color: colors.muted2, textAlign: "center", letterSpacing: 0.3 },
});
