import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { Ionicons } from "@expo/vector-icons";
import { Body, Button, Card, ErrorText, Eyebrow, Screen } from "../ui";
import { HeroHeader } from "../kit";
import { ResumeView } from "../resume/ResumeView";
import { formatDateTime } from "./StudentPage";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colors, radius } from "../../theme";

const FIELDS = [
  { name: "headline", label: "Headline", max: 200, lines: 1, placeholder: "Finance + CS at Tulane, targeting investment banking" },
  { name: "summary", label: "Summary", max: 2000, lines: 4, placeholder: "Two or three sentences on who you are and what you want next." },
  { name: "experience", label: "Experience", max: 4000, lines: 7, placeholder: "One role per line: where, what, and what changed because of you." },
  { name: "skills", label: "Skills", max: 1000, lines: 3, placeholder: "Excel modeling, Python, SQL, valuation" },
];

const BLANK = { headline: "", summary: "", experience: "", skills: "" };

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

const bulletText = (bullet) => `${bullet.lead ?? ""}${bullet.rest ?? ""}`.trim();

/** The sections of a reading whose title has any of `words`. */
const sectionsLike = (reading, words) =>
  (reading?.sections ?? []).filter((section) => words.some((word) => section.title.toLowerCase().includes(word)));

/** What the fields can take from a resume read from a PDF, as the website fills them. The headline has no source in a PDF. */
function fieldsFromReading(reading) {
  const summary = sectionsLike(reading, ["summary", "profile", "objective"])
    .flatMap((section) => section.entries)
    .flatMap((entry) => [entry.heading, ...entry.bullets.map(bulletText)])
    .filter(Boolean)
    .join(" ");
  const experience = sectionsLike(reading, ["experience"])
    .flatMap((section) => section.entries)
    .map((entry) => {
      const parts = [entry.role && `${entry.role}.`, ...entry.bullets.map(bulletText)].filter(Boolean);
      return parts.length > 0 ? `${entry.heading}: ${parts.join(" ")}` : entry.heading;
    })
    .join("\n");
  const skills = sectionsLike(reading, ["skill"])
    .flatMap((section) => section.entries)
    .flatMap((entry) => [entry.heading, ...entry.bullets.map(bulletText)])
    .filter(Boolean)
    .join(", ");
  return { summary, experience, skills };
}

/** The form with each blank field filled from the PDF; anything already written stays. */
function fillBlanks(form, fromPdf) {
  const next = { ...form };
  for (const [name, value] of Object.entries(fromPdf)) {
    if (value && !next[name].trim()) next[name] = value;
  }
  return next;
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

const CONSENT =
  "I authorize Streetcar to read my resume under the FERPA School-Official Authorization. The PDF is sent to Anthropic's Claude to read it. Streetcar does not store the PDF, only the sections read from it.";

/** The consent box and Choose a resume PDF, which opens the phone's Files picker; the PDF is read (POST /me/resume/pdf), never stored. */
function ResumeUpload({ onRead, onCancel }) {
  const [consent, setConsent] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState(null);

  const pick = async () => {
    setError(null);
    if (!consent) return setError("Please agree to send your resume to be read before uploading it.");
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
    <View style={{ gap: 14 }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: consent, disabled: reading }}
        accessibilityLabel={CONSENT}
        onPress={() => !reading && setConsent((on) => !on)}
        style={styles.consent}
      >
        <View style={[styles.box, consent && styles.boxOn]}>
          {consent ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
        </View>
        <Text style={styles.consentText}>{CONSENT}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Choose a resume PDF"
        accessibilityState={{ disabled: reading }}
        disabled={reading}
        onPress={() => void pick()}
        style={styles.zone}
      >
        {reading ? (
          <>
            <ActivityIndicator color={colors.ink} />
            <Text style={styles.zoneTitle}>Reading your resume. This can take up to a minute.</Text>
          </>
        ) : (
          <>
            <Ionicons name="share-outline" size={22} color={colors.ink2} />
            <Text style={styles.zoneTitle}>Choose a resume PDF</Text>
            <Text style={styles.zoneNote}>PDF only, up to 10 MB</Text>
          </>
        )}
      </Pressable>
      <ErrorText>{error}</ErrorText>
      {onCancel && !reading ? <Button title="Cancel" variant="secondary" onPress={onCancel} style={styles.target} /> : null}
    </View>
  );
}

/** A card with an eyebrow on the left and a muted note on the right. */
function Panel({ title, meta, children, testID }) {
  return (
    <View testID={testID}>
      <Card>
        <View style={styles.panelHead}>
          <Eyebrow style={{ flexShrink: 1, marginBottom: 0 }}>{title}</Eyebrow>
          {typeof meta === "string" ? <Text style={styles.meta}>{meta}</Text> : meta}
        </View>
        {children}
      </Card>
    </View>
  );
}

/** YOUR RESUME PDF: the file that was read, with Replace resume and Remove, or the consent and upload when there is none (or while replacing). */
function ResumePdfCard({ reading, loadError, onRead, onRemoved }) {
  const [replacing, setReplacing] = useState(false);
  const [removeError, setRemoveError] = useState(null);

  const remove = async () => {
    setRemoveError(null);
    try {
      await api.removeStructuredResume();
      setReplacing(false);
      onRemoved();
    } catch (e) {
      setRemoveError(e.message);
    }
  };

  return (
    <Panel
      testID="resume-pdf-card"
      title="Your resume PDF"
      meta={reading?.updatedAt ? `Last read ${formatDateTime(reading.updatedAt)}` : undefined}
    >
      {reading === undefined ? <Body muted>Loading your resume…</Body> : null}
      <ErrorText>{loadError}</ErrorText>
      {reading ? (
        <View style={{ gap: 12 }}>
          <View style={styles.file}>
            <Ionicons name="document-text-outline" size={20} color={colors.burgundy} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.fileName}>
                {reading.fileName}
              </Text>
              <Text style={styles.fileNote}>Read by Claude. The fields below and the preview came from it. The PDF is not stored.</Text>
            </View>
          </View>
          <View style={styles.pair}>
            <Button title="Replace resume" variant="secondary" onPress={() => setReplacing(true)} style={[styles.target, { flex: 1 }]} />
            <Button title="Remove" variant="secondary" onPress={() => void remove()} style={[styles.target, { flex: 1 }]} />
          </View>
          <ErrorText>{removeError}</ErrorText>
        </View>
      ) : null}
      {reading !== undefined && (!reading || replacing) ? (
        <View style={reading ? styles.replacing : { marginTop: 4 }}>
          <ResumeUpload
            onRead={(read) => {
              setReplacing(false);
              onRead(read);
            }}
            onCancel={reading ? () => setReplacing(false) : undefined}
          />
        </View>
      ) : null}
    </Panel>
  );
}

/** EDIT THE FIELDS: headline, summary, experience and skills, each with its count, then Save and Saved. */
function FieldsCard({ resume, form, onChange, onSaved }) {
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
    <Panel title="Edit the fields" meta={resume.updatedAt ? `Last updated ${formatDateTime(resume.updatedAt)}` : "Not saved yet"}>
      {FIELDS.map((f) => (
        <View key={f.name} style={{ marginBottom: 14 }}>
          <View style={styles.fieldHead}>
            <Text style={styles.fieldLabel}>{f.label}</Text>
            <Text style={styles.count}>
              {form[f.name].length} / {f.max}
            </Text>
          </View>
          <TextInput
            accessibilityLabel={f.label}
            value={form[f.name]}
            onChangeText={(v) => {
              onChange(f.name, v);
              setSaved(false);
            }}
            placeholder={f.placeholder}
            placeholderTextColor={colors.muted2}
            multiline={f.lines > 1}
            style={[styles.input, f.lines > 1 && { minHeight: f.lines * 22 + 20, textAlignVertical: "top" }]}
          />
          <ErrorText>{problems[f.name]}</ErrorText>
        </View>
      ))}
      <ErrorText>{saveError}</ErrorText>
      <View style={styles.saveRow}>
        <Button title="Save" busy={saving} onPress={save} style={[styles.target, { paddingHorizontal: 24 }]} />
        {saved ? (
          <Text accessibilityRole="alert" style={styles.saved}>
            Saved
          </Text>
        ) : null}
      </View>
    </Panel>
  );
}

/** HOW YOUR ADVISOR AND ALUMNI SEE IT: the read resume, and Open full view at /resumes/<own id>. */
function PreviewCard({ reading, ownId }) {
  return (
    <Panel
      title="How your advisor and alumni see it"
      meta={
        reading && ownId != null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open full view"
            onPress={() => router.push(`/resumes/${ownId}`)}
            style={styles.open}
          >
            <Ionicons name="eye-outline" size={16} color={colors.burgundy} />
            <Text style={styles.openText}>Open full view</Text>
          </Pressable>
        ) : undefined
      }
    >
      {reading ? <ResumeView resume={reading} /> : null}
      {reading === null ? <Body muted>Upload a PDF to see how your advisor and alumni read it.</Body> : null}
    </Panel>
  );
}

/** The Resume tab: the PDF (consent, Choose a resume PDF, Replace, Remove), the fields it fills, and how an advisor or alum reads it. */
export function ResumePlace() {
  const [form, setForm] = useState(BLANK);
  const [reading, setReading] = useState(undefined); // undefined while loading, null when none
  const [readingError, setReadingError] = useState(null);
  const [ownId, setOwnId] = useState(null);
  /* the copy the last save returned, which stands in for the one loaded */
  const [saved, setSaved] = useState(null);
  /* the form starts from each copy the API hands back */
  const load = useCallback(
    () =>
      api.resume().then((loaded) => {
        setForm(toForm(loaded));
        setSaved(null);
        return loaded;
      }),
    [],
  );
  const { data, error, loading, reload } = useLoad(load);

  useEffect(() => {
    let cancelled = false;
    api
      .structuredResume()
      .then((loaded) => !cancelled && setReading(loaded ?? null))
      .catch((e) => {
        if (cancelled) return;
        setReadingError(e.message);
        setReading(null);
      });
    /* the account id is only for Open full view; without it the link stays hidden */
    api
      .account()
      .then((account) => !cancelled && setOwnId(account?.id ?? null))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const read = (next) => {
    setReading(next);
    setReadingError(null);
    setForm((previous) => fillBlanks(previous, fieldsFromReading(next)));
  };

  const resume = saved ?? data;

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <HeroHeader
        title="RESUME."
        subline="ONE RESUME, READ FROM YOUR PDF."
        lede="Upload once, fix any field, and see what your advisor and alumni read."
      />
      <View style={styles.rule} />
      <ResumePdfCard reading={reading} loadError={readingError} onRead={read} onRemoved={() => setReading(null)} />
      {error && !data ? (
        <Card>
          <ErrorText>{error}</ErrorText>
          <Button title="Try again" variant="secondary" onPress={reload} style={[styles.target, { marginTop: 12 }]} />
        </Card>
      ) : null}
      {!data && !error ? <Body muted>Loading your resume…</Body> : null}
      {resume ? (
        <FieldsCard
          resume={resume}
          form={form}
          onChange={(name, value) => setForm((previous) => ({ ...previous, [name]: value }))}
          onSaved={setSaved}
        />
      ) : null}
      <PreviewCard reading={reading} ownId={ownId} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rule: { height: 2, backgroundColor: colors.ink, marginHorizontal: -16, marginBottom: 4 },
  panelHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  meta: { fontSize: 13, color: colors.muted },
  file: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14, borderRadius: radius, borderWidth: 1, borderColor: colors.hairline },
  fileName: { fontSize: 15, fontWeight: "600", color: colors.ink },
  fileNote: { marginTop: 2, fontSize: 13, lineHeight: 18, color: colors.muted },
  pair: { flexDirection: "row", gap: 10 },
  target: { minHeight: 44 },
  replacing: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.hairline },
  consent: { flexDirection: "row", gap: 12, alignItems: "flex-start", minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 1, borderColor: colors.hairlineStrong, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  consentText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.ink2 },
  zone: {
    minHeight: 44,
    alignItems: "center",
    gap: 4,
    paddingVertical: 22,
    paddingHorizontal: 16,
    borderRadius: radius,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.hairlineStrong,
  },
  zoneTitle: { fontSize: 15, fontWeight: "700", color: colors.ink, textAlign: "center" },
  zoneNote: { fontSize: 13, color: colors.muted },
  fieldHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 6 },
  fieldLabel: { fontSize: 14, fontWeight: "600", color: colors.ink2 },
  count: { fontSize: 12, color: colors.muted2, fontVariant: ["tabular-nums"] },
  input: {
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: radius,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.ink,
  },
  saveRow: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 4 },
  saved: { fontSize: 14, color: "#047857", fontWeight: "600" },
  open: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  openText: { fontSize: 14, fontWeight: "600", color: colors.burgundy },
});
