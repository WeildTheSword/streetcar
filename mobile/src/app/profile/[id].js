import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Body, Button, ErrorText, Field, Screen } from "../../components/ui";
import { api } from "../../lib/api";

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
      router.back();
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
            <Field
              label="GPA"
              value={values.gpa}
              onChangeText={set("gpa")}
              placeholder="3.50"
              keyboardType="decimal-pad"
            />
            <Field
              label="Completed courses"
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
            <ErrorText>{error}</ErrorText>
            <Button
              title={isNew ? "Create profile" : "Save changes"}
              onPress={save}
              busy={busy}
              style={{ marginTop: 8 }}
            />
            <Button title="Cancel" variant="secondary" onPress={() => router.back()} disabled={busy} />
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
