import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { Body, Button, Card, Eyebrow, Field } from "../ui";
import { colors } from "../../theme";
import { Combobox } from "./Combobox";
import { CAREER_GOALS, DEFAULT_GRAD_TERM, GRAD_TERMS, MAJORS } from "./data";

/** Phase one: the student's programme and goal. Their record comes next, from their transcript. */
export function ProfilePhase({ onSubmit }) {
  const [major, setMajor] = useState(MAJORS[0]);
  const [term, setTerm] = useState(DEFAULT_GRAD_TERM);
  const [goal, setGoal] = useState(CAREER_GOALS[0]);
  const [focus, setFocus] = useState("");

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
        <Combobox label="Major / program" options={MAJORS} value={major} onChange={setMajor} searchPlaceholder="Search or type your major" />
        <Combobox label="Expected graduation" options={GRAD_TERMS} value={term} onChange={setTerm} searchPlaceholder="Search or type a term" />
        <Combobox label="Where do you want to end up?" options={CAREER_GOALS} value={goal} onChange={setGoal} searchPlaceholder="Search or type a goal" />
        <Field
          label="Anything Streetcar should weigh (optional)"
          value={focus}
          onChangeText={setFocus}
          placeholder="e.g. NYC only"
        />
        <Button title="Next: upload your transcript" onPress={onSubmit} style={{ marginTop: 4 }} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 4, fontSize: 24, fontWeight: "800", letterSpacing: -0.6, color: colors.ink },
});
