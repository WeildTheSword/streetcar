import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button } from "../ui";
import { colors, type } from "../../theme";
import { Combobox } from "./Combobox";
import { CAREER_GOALS, DEFAULT_GRAD_TERM, GRAD_TERMS, MAJORS, PROFILE_WALK } from "./data";
import { BoardingFrame } from "./ScanStep";

/** Step one, in the ALL ABOARD frame: the student's programme, graduation and goal. Their record
 *  comes next, from their transcript. `saved` is what they answered last time (GET /me/onboarding),
 *  or null: once it arrives it fills every field they have not already changed. Next hands the
 *  answers to `onSubmit` as {major, expectedGraduation, careerGoal}. */
export function ProfilePhase({ saved, onSubmit }) {
  /* what the student has changed here; a field they have not touched shows their saved answer,
     or the form's default, so answers arriving late never overwrite a change */
  const [edits, setEdits] = useState({});
  const edit = (field) => (value) => setEdits((before) => ({ ...before, [field]: value }));
  const major = edits.major ?? saved?.major ?? MAJORS[0];
  const term = edits.expectedGraduation ?? saved?.expectedGraduation ?? DEFAULT_GRAD_TERM;
  const goal = edits.careerGoal ?? saved?.careerGoal ?? CAREER_GOALS[0];
  /* the walk moves on as the fields are answered: programme and graduation, then the goal, then Next */
  const at = saved || edits.careerGoal ? 2 : edits.major || edits.expectedGraduation ? 1 : 0;

  const submit = () => onSubmit({ major, expectedGraduation: term, careerGoal: goal });

  return (
    <BoardingFrame step={0} lines={PROFILE_WALK} at={at}>
      <Text style={type.eyebrow}>Step one</Text>
      <Text accessibilityRole="header" style={styles.title}>Load your student profile</Text>
      <Text style={styles.lede}>
        Streetcar will read your unofficial transcript and issue your Streetcar ticket: your match scores, the courses that
        actually move you toward your goal, and the alumni already doing that work.
      </Text>
      <Combobox label="Major / program" options={MAJORS} value={major} onChange={edit("major")} searchPlaceholder="Search or type your major" />
      <Combobox
        label="Expected graduation"
        options={GRAD_TERMS}
        value={term}
        onChange={edit("expectedGraduation")}
        searchPlaceholder="Search or type a term"
      />
      <Combobox
        label="Where do you want to end up?"
        options={CAREER_GOALS}
        value={goal}
        onChange={edit("careerGoal")}
        searchPlaceholder="Search or type a goal"
      />
      <Text style={styles.hint}>Streetcar weights your course and alumni matches toward this goal. You can change it any time.</Text>
      <View style={styles.promise}>
        <Ionicons name="shield-checkmark-outline" size={16} color={colors.live.go} />
        <Text style={styles.promiseText}>Nothing is read until you agree on the next step.</Text>
      </View>
      <Button title="Next: upload your transcript" onPress={submit} style={styles.next} />
    </BoardingFrame>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 6, fontSize: 30, lineHeight: 32, fontWeight: "900", letterSpacing: -1, color: colors.ink },
  lede: { marginTop: 8, marginBottom: 18, fontSize: 15, lineHeight: 22, color: colors.muted },
  hint: { marginTop: -4, fontSize: 13.5, lineHeight: 19, color: colors.muted },
  promise: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 16 },
  promiseText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: colors.muted },
  next: { marginTop: 16, minHeight: 44 },
});
