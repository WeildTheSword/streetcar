import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, Eyebrow, Field } from "../ui";
import { colors } from "../../theme";
import { CAREER_GOALS, GRAD_TERMS, MAJORS } from "./data";

/** A row of options, one chosen. */
function Choice({ label, options, value, onChange }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Eyebrow style={{ marginBottom: 6 }}>{label}</Eyebrow>
      <View style={styles.chips}>
        {options.map((option) => {
          const on = option === value;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={option}
              onPress={() => onChange(option)}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={[styles.chipText, on && { color: "#fff" }]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Phase one: the student's programme and goal. Their record comes next, from their transcript. */
export function ProfilePhase({ onSubmit }) {
  const [major, setMajor] = useState(MAJORS[0]);
  const [term, setTerm] = useState(GRAD_TERMS[0]);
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
        <Choice label="Major / program" options={MAJORS} value={major} onChange={setMajor} />
        <Choice label="Expected graduation" options={GRAD_TERMS} value={term} onChange={setTerm} />
        <Choice label="Where do you want to end up?" options={CAREER_GOALS} value={goal} onChange={setGoal} />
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
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.hairlineStrong, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, color: colors.ink },
});
