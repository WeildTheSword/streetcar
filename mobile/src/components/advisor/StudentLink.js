import { Pressable, Text } from "react-native";
import { router } from "expo-router";
import { colors } from "../../theme";

/** A student's name that opens their record. */
export function StudentLink({ id, name }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Open ${name}`}
      onPress={() => router.push({ pathname: "/advisor-records/student", params: { id: String(id) } })}
    >
      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.burgundy }}>{name}</Text>
    </Pressable>
  );
}
