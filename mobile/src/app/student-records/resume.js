import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Body, Button, Card, ErrorText, Eyebrow, Field, Loadable, Screen } from "../../components/ui";
import { ResumeView } from "../../components/resume/ResumeView";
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

const MAX_BYTES = 10 * 1024 * 1024;
const FALLBACK = {
  400: "That file is not a PDF. Save your resume as a PDF and try again.",
  413: "That file is too large. The limit is 10 MB.",
  422: "That file does not look like a resume.",
  502: "We could not read that resume. Please try again in a moment.",
  503: "Reading resumes is not set up on this server.",
};
const plain = (e) =>
  e.message && !e.message.startsWith("Request failed") ? e.message : FALLBACK[e.status] ?? "Something went wrong. Please try again.";
const isPdf = (file) => !file.mimeType || file.mimeType === "application/pdf" || /\.pdf$/i.test(file.name ?? "");

/** The student agrees, picks a resume PDF, and it is read and saved (POST /me/resume/pdf); the PDF is not stored. */
function ResumeUpload({ onRead, onCancel }) {
  const [consent, setConsent] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState(null);

  const pick = async () => {
    setError(null);
    let picked;
    try {
      picked = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
    } catch {
      setError("The file picker could not open. Please try again.");
      return;
    }
    if (picked.canceled || !picked.assets?.length) return;
    const file = picked.assets[0];
    if (!isPdf(file)) return setError(FALLBACK[400]);
    if (file.size != null && file.size > MAX_BYTES) return setError(FALLBACK[413]);
    setReading(true);
    try {
      onRead(await api.uploadResume(file));
    } catch (e) {
      setError(plain(e));
    } finally {
      setReading(false);
    }
  };

  return (
    <Card>
      <Eyebrow>Upload your resume</Eyebrow>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: consent, disabled: reading }}
        accessibilityLabel="I authorize Streetcar to read my resume under the FERPA School-Official Authorization."
        onPress={() => !reading && setConsent((on) => !on)}
        style={styles.consent}
      >
        <View style={[styles.box, consent && styles.boxOn]}>{consent && <Text style={styles.tick}>x</Text>}</View>
        <View style={{ flex: 1 }}>
          <Body style={{ fontWeight: "600" }}>
            I authorize Streetcar to read my resume under the FERPA School-Official Authorization.
          </Body>
          <Body muted style={{ marginTop: 2 }}>
            Your PDF is sent to Anthropic&apos;s Claude to read it. Streetcar does not store the PDF, only the
            sections read from it.
          </Body>
        </View>
      </Pressable>
      <ErrorText>{error}</ErrorText>
      {reading ? (
        <View style={styles.reading} accessibilityRole="progressbar">
          <ActivityIndicator color={colors.ink} />
          <Body muted style={{ textAlign: "center" }}>Reading your resume. This can take up to a minute.</Body>
        </View>
      ) : (
        <Button
          title={error ? "Try again" : "Choose your resume PDF"}
          onPress={() => void pick()}
          disabled={!consent}
          style={{ marginTop: 14 }}
        />
      )}
      {onCancel && !reading && <Button title="Cancel" variant="secondary" onPress={onCancel} style={{ marginTop: 10 }} />}
    </Card>
  );
}

/** The resume read from a PDF: an upload when there is none, otherwise the resume with Replace and Remove. */
function ReadResume() {
  const [reading, setReading] = useState(undefined); // undefined while loading, null when none
  const [loadError, setLoadError] = useState(null);
  const [replacing, setReplacing] = useState(false);
  const [removeError, setRemoveError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .structuredResume()
      .then((loaded) => !cancelled && setReading(loaded ?? null))
      .catch((e) => {
        if (cancelled) return;
        setLoadError(e.message);
        setReading(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const remove = async () => {
    setRemoveError(null);
    try {
      await api.removeStructuredResume();
      setReading(null);
      setReplacing(false);
    } catch (e) {
      setRemoveError(e.message);
    }
  };

  if (reading === undefined) return <ActivityIndicator color={colors.ink} style={{ marginVertical: 16 }} />;
  return (
    <View style={{ gap: 14, marginBottom: 16 }}>
      <ErrorText>{loadError}</ErrorText>
      {(!reading || replacing) && (
        <ResumeUpload
          onRead={(read) => {
            setReading(read);
            setReplacing(false);
          }}
          onCancel={reading ? () => setReplacing(false) : undefined}
        />
      )}
      {reading && (
        <>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="Replace resume" variant="secondary" onPress={() => setReplacing(true)} style={{ flex: 1 }} />
            <Button title="Remove" variant="secondary" onPress={() => void remove()} style={{ flex: 1 }} />
          </View>
          <ErrorText>{removeError}</ErrorText>
          <ResumeView resume={reading} />
        </>
      )}
    </View>
  );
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
      <ReadResume />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(loaded) => <ResumeForm resume={saved ?? loaded} onSaved={setSaved} />}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  count: { fontSize: 11, color: colors.muted2, textAlign: "right", marginTop: -10, marginBottom: 8 },
  consent: { flexDirection: "row", gap: 12, marginTop: 10, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.hairline, backgroundColor: "#fafafa" },
  box: { width: 18, height: 18, marginTop: 2, borderRadius: 4, borderWidth: 1, borderColor: colors.hairlineStrong, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tick: { color: "#fff", fontSize: 12, fontWeight: "700" },
  reading: { alignItems: "center", gap: 10, paddingVertical: 20 },
  saved: { marginTop: 10, fontSize: 13, color: "#047857", fontWeight: "600" },
});
