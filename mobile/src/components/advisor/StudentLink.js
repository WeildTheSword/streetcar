import { Pressable, Text } from "react-native";
import { router } from "expo-router";
import { colors } from "../../theme";

/** Opens a student's record, or the student list when there is no student to open. */
export function openStudent(id) {
  if (id === null || id === undefined || id === "") {
    router.push("/advisor/students");
    return;
  }
  router.push({ pathname: "/advisor-records/student", params: { id: String(id) } });
}

/** A student's name that opens their record. */
export function StudentLink({ id, name }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Open ${name}`} onPress={() => openStudent(id)}>
      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.burgundy }}>{name}</Text>
    </Pressable>
  );
}
