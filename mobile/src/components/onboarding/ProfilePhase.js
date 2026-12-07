import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, Eyebrow, Field } from "../ui";
import { colors } from "../../theme";
import { FerpaSheet } from "./FerpaSheet";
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

/** Phase one: the student's Splash Card, programme, goal and consent. */
export function ProfilePhase({ onSubmit }) {
  const [splashId, setSplashId] = useState("425006469");
  const [major, setMajor] = useState(MAJORS[0]);
  const [term, setTerm] = useState(GRAD_TERMS[0]);
  const [goal, setGoal] = useState(CAREER_GOALS[0]);
  const [focus, setFocus] = useState("");
  const [consent, setConsent] = useState(true);
  const valid = /^\d{9}$/.test(splashId);

  return (
    <>
      <Eyebrow>First session</Eyebrow>
      <Text accessibilityRole="header" style={styles.title}>Load your student profile</Text>
      <Body muted style={{ marginTop: 6, marginBottom: 14 }}>
        Streetcar will pull your degree audit and assemble your career fingerprint: your match
        scores, the courses that actually move you toward your goal, and the alumni already doing
        that work.
      </Body>
      <Card>
        <Field
          label="Student Splash Card ID"
          value={splashId}
          onChangeText={(text) => setSplashId(text.replace(/\D/g, "").slice(0, 9))}
          placeholder="Nine-digit ID"
          keyboardType="number-pad"
          maxLength={9}
        />
        {!valid && <Body muted style={{ marginTop: -8, marginBottom: 12 }}>Splash Card numbers are 9 digits, no letters.</Body>}
        <Choice label="Major / program" options={MAJORS} value={major} onChange={setMajor} />
        <Choice label="Expected graduation" options={GRAD_TERMS} value={term} onChange={setTerm} />
        <Choice label="Where do you want to end up?" options={CAREER_GOALS} value={goal} onChange={setGoal} />
        <Field
          label="Anything Streetcar should weigh (optional)"
          value={focus}
          onChangeText={setFocus}
          placeholder="e.g. NYC only"
        />
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consent }}
          accessibilityLabel="I authorize Streetcar to read my degree audit under the FERPA School-Official Authorization."
          onPress={() => setConsent((on) => !on)}
          style={styles.consent}
        >
          <View style={[styles.box, consent && styles.boxOn]}>{consent && <Text style={styles.tick}>x</Text>}</View>
          <View style={{ flex: 1 }}>
            <Body style={{ fontWeight: "600" }}>
              I authorize Streetcar to read my degree audit under the FERPA School-Official Authorization.
            </Body>
            <Body muted style={{ marginTop: 2 }}>
              Streetcar logs every lookup to the audit trail. Every view is attributable.
            </Body>
          </View>
        </Pressable>
        <FerpaSheet />
        <Button title="Pull my transcript" onPress={onSubmit} disabled={!valid || !consent} style={{ marginTop: 14 }} />
        <Body muted style={{ marginTop: 10, textAlign: "center" }}>Read-only. No data leaves Tulane systems.</Body>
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
  consent: { flexDirection: "row", gap: 12, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.hairline, backgroundColor: "#fafafa" },
  box: { width: 18, height: 18, marginTop: 2, borderRadius: 4, borderWidth: 1, borderColor: colors.hairlineStrong, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tick: { color: "#fff", fontSize: 12, fontWeight: "700" },
});
