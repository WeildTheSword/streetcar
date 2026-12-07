import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { Body, Button, Card, Eyebrow, Field } from "../ui";
import { colors } from "../../theme";
import { Combobox } from "./Combobox";
import { CAREER_GOALS, DEFAULT_GRAD_TERM, GRAD_TERMS, MAJORS } from "./data";

/** Phase one: the student's programme and goal. Their record comes next, from their transcript.
 *  `saved` is what they answered last time (GET /me/onboarding), or null: once it arrives it fills
 *  every field they have not already changed. Next hands the answers to `onSubmit` as
 *  {major, expectedGraduation, careerGoal, focus}, focus null when left blank. */
export function ProfilePhase({ saved, onSubmit }) {
  /* what the student has changed here; a field they have not touched shows their saved answer,
     or the form's default, so answers arriving late never overwrite a change */
  const [edits, setEdits] = useState({});
  const edit = (field) => (value) => setEdits((before) => ({ ...before, [field]: value }));
  const major = edits.major ?? saved?.major ?? MAJORS[0];
  const term = edits.expectedGraduation ?? saved?.expectedGraduation ?? DEFAULT_GRAD_TERM;
  const goal = edits.careerGoal ?? saved?.careerGoal ?? CAREER_GOALS[0];
  const focus = edits.focus ?? saved?.focus ?? "";

  const submit = () =>
    onSubmit({ major, expectedGraduation: term, careerGoal: goal, focus: focus.trim() || null });

  return (
    <>
      <Eyebrow>First session</Eyebrow>
      <Text accessibilityRole="header" style={styles.title}>Load your student profile</Text>
      <Body muted style={{ marginTop: 6, marginBottom: 14 }}>
        Streetcar will read your unofficial transcript and assemble your career fingerprint: your match
        scores, the courses that actually move you toward your goal, and the alumni already doing
        that work.
      </Body>
      <Card>
        <Combobox label="Major / program" options={MAJORS} value={major} onChange={edit("major")} searchPlaceholder="Search or type your major" />
        <Combobox label="Expected graduation" options={GRAD_TERMS} value={term} onChange={edit("expectedGraduation")} searchPlaceholder="Search or type a term" />
        <Combobox label="Where do you want to end up?" options={CAREER_GOALS} value={goal} onChange={edit("careerGoal")} searchPlaceholder="Search or type a goal" />
        <Field
          label="Anything Streetcar should weigh (optional)"
          value={focus}
          onChangeText={edit("focus")}
          placeholder="e.g. NYC only"
        />
        <Button title="Next: upload your transcript" onPress={submit} style={{ marginTop: 4 }} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 4, fontSize: 24, fontWeight: "800", letterSpacing: -0.6, color: colors.ink },
});
