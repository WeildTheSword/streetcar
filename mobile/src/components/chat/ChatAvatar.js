import { StyleSheet, Text, View } from "react-native";
import { AlumniIcon } from "../character/AlumniIcon";
import { colors } from "../../theme";

const initialsOf = (name) =>
  String(name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

/** A person in a chat: their alumni icon (their character when they made one), else their initials. */
export function ChatAvatar({ person, size = 40 }) {
  if (person.character || person.role === "ALUMNI") {
    return <AlumniIcon name={person.name} id={person.userId} character={person.character} size={size} />;
  }
  return (
    <View accessible accessibilityLabel={person.name} testID="chat-initials" style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.text, { fontSize: size * 0.36 }]}>{initialsOf(person.name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: "center", justifyContent: "center", backgroundColor: "#efece6" },
  text: { fontWeight: "600", color: colors.ink2 },
});
