import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Body, Button, ErrorText, Eyebrow, Field, Screen } from "../../components/ui";
import { api } from "../../lib/api";
import { colors } from "../../theme";

const BLANK = { gpa: "", completedCourses: "", major: "", careerGoal: "" };

/** Same rules as the backend's SubmissionValidator, checked here first for a quicker answer. */
function validate(values) {
  if ([values.completedCourses, values.major, values.careerGoal].some((v) => !v.trim())) {
    return "Please fill in every field. Enter None if no courses are completed.";
  }
  if (!/^\d(\.\d{1,2})?$/.test(values.gpa.trim()) || Number(values.gpa) > 4) {
    return "GPA must be between 0 and 4, with at most two decimals.";
  }
  return null;
}

/** Creates (id = "new") or edits one profile submission. */
export default function ProfileForm() {
  const { id } = useLocalSearchParams();
  const isNew = id === "new";
  const [values, setValues] = useState(BLANK);
  const [loading, setLoading] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const backTimer = useRef(null);

  useEffect(() => () => clearTimeout(backTimer.current), []);

  useEffect(() => {
    if (isNew) return;
    api
      .submission(id)
      .then((s) =>
        setValues({
          gpa: String(s.gpa),
          completedCourses: s.completedCourses,
          major: s.major,
          careerGoal: s.careerGoal,
        }),
      )
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const set = (key) => (text) => setValues((v) => ({ ...v, [key]: text }));

  async function save() {
    const problem = validate(values);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    const body = {
      gpa: Number(values.gpa),
      completedCourses: values.completedCourses.trim(),
      major: values.major.trim(),
      careerGoal: values.careerGoal.trim(),
    };
    try {
      if (isNew) await api.createSubmission(body);
      else await api.updateSubmission(id, body);
      setSaved(true);
      setBusy(false);
      backTimer.current = setTimeout(() => router.back(), 500);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: isNew ? "New profile" : `Edit profile #${id}` }} />
      <Screen>
        {loading ? (
          <Body muted>Loading the profile.</Body>
        ) : (
          <>
            <View style={styles.head}>
              <Eyebrow>{isNew ? "Create" : "Edit"}</Eyebrow>
              <Text style={styles.required}>All fields are required</Text>
            </View>
            <Field
              label="GPA (0-4)"
              value={values.gpa}
              onChangeText={set("gpa")}
              placeholder="3.50"
              keyboardType="decimal-pad"
            />
            <Field
              label="Completed courses (or None)"
              value={values.completedCourses}
              onChangeText={set("completedCourses")}
              placeholder="CMPS 1500, FINE 3010"
              multiline
              style={{ minHeight: 80, textAlignVertical: "top" }}
            />
            <Field label="Major" value={values.major} onChangeText={set("major")} placeholder="Finance + CS" />
            <Field
              label="Career goal"
              value={values.careerGoal}
              onChangeText={set("careerGoal")}
              placeholder="Investment Banking"
            />
            <View style={styles.buttons}>
              <Button
                title="Cancel"
                variant="secondary"
                onPress={() => router.back()}
                disabled={busy || saved}
                style={styles.half}
              />
              <Button
                title={isNew ? "Save profile" : "Save changes"}
                onPress={save}
                busy={busy}
                disabled={saved}
                style={styles.half}
              />
            </View>
            <ErrorText>{error}</ErrorText>
            {saved && (
              <View style={styles.savedRow}>
                <Ionicons name="checkmark" size={18} color={colors.green} />
                <Text style={styles.saved}>Academic profile saved.</Text>
              </View>
            )}
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  required: { fontSize: 13, color: colors.muted },
  buttons: { flexDirection: "row", gap: 10, marginTop: 8 },
  half: { flex: 1, minHeight: 44 },
  savedRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 },
  saved: { fontSize: 15, fontWeight: "600", color: colors.green },
});
