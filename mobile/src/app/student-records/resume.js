import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button, Card, ErrorText, Eyebrow, Field, Loadable, Screen } from "../../components/ui";
import { StudentPageHeader, formatDateTime } from "../../components/student/StudentPage";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colors } from "../../theme";

const FIELDS = [
  { name: "headline", label: "Headline", max: 200, lines: 1, placeholder: "Finance + CS at Tulane, targeting investment banking" },
  { name: "summary", label: "Summary", max: 2000, lines: 4, placeholder: "Two or three sentences on who you are and what you want next." },
  { name: "experience", label: "Experience", max: 4000, lines: 7, placeholder: "One role per line: where, what, and what changed because of you." },
  { name: "skills", label: "Skills", max: 1000, lines: 3, placeholder: "Excel modeling, Python, SQL, valuation" },
];

const toForm = (r) => ({
  headline: r?.headline ?? "",
  summary: r?.summary ?? "",
  experience: r?.experience ?? "",
  skills: r?.skills ?? "",
});

/** Field-by-field problems, the same checks PUT /me/resume makes. */
function problemsWith(form) {
  const problems = {};
  if (!form.headline.trim()) problems.headline = "Enter a headline.";
  for (const f of FIELDS) {
    if (form[f.name].length > f.max) problems[f.name] = `Keep the ${f.label.toLowerCase()} to ${f.max} characters.`;
  }
  return problems;
}

/** The form, starting from the resume the API returned. */
function ResumeForm({ resume, onSaved }) {
  const [form, setForm] = useState(() => toForm(resume));
  const [problems, setProblems] = useState({});
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaved(false);
    setSaveError(null);
    const found = problemsWith(form);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      onSaved(await api.saveResume({ ...form, headline: form.headline.trim() }));
      setSaved(true);
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <Eyebrow>{resume.updatedAt ? `Last updated ${formatDateTime(resume.updatedAt)}` : "Not saved yet"}</Eyebrow>
      {FIELDS.map((f) => (
        <View key={f.name}>
          <Field
            label={f.label}
            value={form[f.name]}
            onChangeText={(v) => {
              setForm((prev) => ({ ...prev, [f.name]: v }));
              setSaved(false);
            }}
            placeholder={f.placeholder}
            multiline={f.lines > 1}
            style={f.lines > 1 ? { minHeight: f.lines * 22 + 20, textAlignVertical: "top" } : undefined}
          />
          <Text style={styles.count}>
            {form[f.name].length}/{f.max}
          </Text>
          <ErrorText>{problems[f.name]}</ErrorText>
        </View>
      ))}
      <ErrorText>{saveError}</ErrorText>
      <Button title="Save" busy={saving} onPress={save} style={{ marginTop: 8 }} />
      {saved && (
        <Text accessibilityRole="alert" style={styles.saved}>
          Saved
        </Text>
      )}
    </Card>
  );
}

/** Resume: the student's resume, edited in place and saved to their account. */
export default function StudentResume() {
  const { data, error, loading, reload } = useLoad(api.resume);
  /* the copy the last save returned, which stands in for the one loaded */
  const [saved, setSaved] = useState(null);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <StudentPageHeader title="Resume" lede="What your advisor sees before each session. Keep it current." />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(loaded) => <ResumeForm resume={saved ?? loaded} onSaved={setSaved} />}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  count: { fontSize: 11, color: colors.muted2, textAlign: "right", marginTop: -10, marginBottom: 8 },
  saved: { marginTop: 10, fontSize: 13, color: "#047857", fontWeight: "600" },
});
