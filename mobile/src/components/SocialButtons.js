import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { APPLE_SIGN_IN_ENABLED, GOOGLE_SIGN_IN_ENABLED } from "../lib/googleSignIn";
import { colors } from "../theme";

/* the ways in through another account, each shown only when the app
   knows where Supabase is; Apple first, and as prominent as Google, as
   the App Store asks */
export const SOCIAL = [
  { provider: "apple", name: "Apple", icon: "apple", size: 21, on: APPLE_SIGN_IN_ENABLED },
  /* Google's own four-colour G, as its sign-in branding asks */
  {
    provider: "google",
    name: "Google",
    image: require("../../assets/google-g.png"),
    size: 18,
    on: GOOGLE_SIGN_IN_ENABLED,
  },
].filter((way) => way.on);

/** "Continue with Apple" and "Continue with Google", one under the other.
 *  `pending` is the provider being signed in with, to show it working. */
export function SocialButtons({ busy, pending, onPress, style }) {
  if (SOCIAL.length === 0) return null;
  return (
    <View style={[styles.list, style]}>
      {SOCIAL.map((way) => (
        <Pressable
          key={way.provider}
          accessibilityRole="button"
          accessibilityLabel={`Continue with ${way.name}`}
          disabled={busy}
          onPress={() => onPress(way.provider)}
          style={({ pressed }) => [styles.button, pressed && { backgroundColor: colors.sidebar }]}
        >
          {pending === way.provider ? (
            <ActivityIndicator color={colors.ink} />
          ) : way.image ? (
            <Image source={way.image} style={{ width: way.size, height: way.size }} />
          ) : (
            <FontAwesome name={way.icon} size={way.size} color={colors.ink} />
          )}
          <Text style={styles.text}>Continue with {way.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 11,
    borderWidth: 1.2,
    borderColor: "#e2e1dc",
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  text: { fontSize: 15, fontWeight: "600", color: colors.ink },
});
