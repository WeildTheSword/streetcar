import { Pressable, StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { colors } from "../theme";

/** "‹ Back": to the screen before, or to the welcome when there is none
 *  (the app was opened straight onto this one). */
export function BackButton({ style }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={12}
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/start"))}
      style={style}
    >
      <Text style={styles.text}>‹ Back</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 17, fontWeight: "500", color: colors.ink },
});
