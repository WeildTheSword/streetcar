import { StyleSheet, Text } from "react-native";
import { colors } from "../theme";

/** The line shown beside a heart or a choice that could not be saved; nothing while `message` is empty. */
export function SaveError({ message }) {
  if (!message) return null;
  return (
    <Text accessibilityRole="alert" style={styles.text}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 13, color: colors.danger, marginTop: 4 },
});
