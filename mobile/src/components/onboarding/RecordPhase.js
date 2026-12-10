import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Body, Button, ErrorText } from "../ui";
import { AuditReview } from "../audit/AuditReview";
import { TRANSCRIPT_STEPS } from "../audit/auditSteps";
import { api } from "../../lib/api";
import { saveCompletedCourses } from "../../lib/useCompletedCourses";
import { colors, type } from "../../theme";
import { RECORD_WALK } from "./data";
import { FerpaSheet } from "./FerpaSheet";
import { BoardingFrame } from "./ScanStep";

const MAX_BYTES = 10 * 1024 * 1024;

/* a plain message for a failure the server did not explain */
const FALLBACK = {
  400: "That file is not a PDF. Download your unofficial transcript as a PDF and try again.",
  413: "That file is too large. The limit is 10 MB.",
  422: "That file does not look like a Tulane unofficial transcript.",
  502: "We could not read that transcript. Please try again in a moment.",
  503: "Reading transcripts is not set up on this server.",
};
const plain = (e) =>
  e.message && !e.message.startsWith("Request failed") ? e.message : FALLBACK[e.status] ?? "Something went wrong. Please try again.";

const isPdf = (file) =>
  !file.mimeType || file.mimeType === "application/pdf" || /\.pdf$/i.test(file.name ?? "");

/* where the walk stands: its first two lines happen away from Streetcar, so it dwells on each, then
   the tick box, the PDF, and the check; as the web's RECORD_AT and WALK_MS */
const WALK_MS = 2600;
const walkAt = (step, consent, intro) =>
  step === "review" || step === "saving" ? 4 : consent || step === "reading" ? 3 : Math.min(intro, 2);

/** Step two, in the ALL ABOARD frame: the student uploads their unofficial transcript as a PDF,
 *  agrees first, checks the courses read from it by term, and saves them (PUT /me/completed-courses).
 *  `onSaved(saved, terms)` moves on with the list the server kept and the reading's per-term notes and
 *  totals. The PDF itself is never stored. Save stays pinned below the slip while the list scrolls. */
export function RecordPhase({ profileId, onSaved }) {
  const [step, setStep] = useState("choose"); // choose, reading, review, saving
  const [consent, setConsent] = useState(false);
  const [courses, setCourses] = useState([]);
  const [terms, setTerms] = useState([]);
  const [error, setError] = useState(null);
  const [intro, setIntro] = useState(0);

  useEffect(() => {
    const timers = [1, 2].map((line) => setTimeout(() => setIntro(line), WALK_MS * line));
    return () => timers.forEach(clearTimeout);
  }, []);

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
    if (!isPdf(file)) {
      setError(FALLBACK[400]);
      return;
    }
    if (file.size != null && file.size > MAX_BYTES) {
      setError(FALLBACK[413]);
      return;
    }
    setStep("reading");
    try {
      const result = await api.transcript(file);
      setCourses(result.courses);
      setTerms(result.terms ?? []);
      setStep("review");
    } catch (e) {
      setError(plain(e));
      setStep("choose");
    }
  };

  const save = async () => {
    setError(null);
    setStep("saving");
    try {
      onSaved(await saveCompletedCourses(profileId, courses), terms);
    } catch (e) {
      setError(plain(e));
      setStep("review");
    }
  };

  const remove = (course) => setCourses((list) => list.filter((c) => c !== course));
  const at = walkAt(step, consent, intro);

  if (step === "review" || step === "saving") {
    const saveButton = (
      <Button
        title={courses.length === 1 ? "Save 1 course" : `Save ${courses.length} courses`}
        onPress={() => void save()}
        busy={step === "saving"}
        disabled={courses.length === 0}
        style={styles.big}
      />
    );
    return (
      <BoardingFrame step={1} lines={RECORD_WALK} at={at} footer={saveButton}>
        <Text style={type.eyebrow}>Step two</Text>
        <Text accessibilityRole="header" style={styles.title}>Check your courses</Text>
        <Body muted style={styles.lede}>
          {courses.length === 0
            ? "Nothing is left to save. Upload a different PDF to start again."
            : "This is what was read from your transcript. Remove anything that is not right, then save."}
        </Body>
        <AuditReview courses={courses} onRemove={remove} terms={terms} />
        <ErrorText>{error}</ErrorText>
        <Button
          title="Upload a different PDF"
          variant="secondary"
          onPress={() => {
            setError(null);
            setStep("choose");
          }}
          disabled={step === "saving"}
          style={[styles.big, { marginTop: 14 }]}
        />
      </BoardingFrame>
    );
  }

  const reading = step === "reading";
  return (
    <BoardingFrame step={1} lines={RECORD_WALK} at={at}>
      <Text style={type.eyebrow}>Step two</Text>
      <Text accessibilityRole="header" style={styles.title}>Show us your transcript.</Text>
      <Body muted style={styles.lede}>
        We need your unofficial transcript, as a PDF. Streetcar reads the courses on it, and you check every one before
        anything is saved.
      </Body>
      {TRANSCRIPT_STEPS.map((text, i) => (
        <View key={text} style={styles.step}>
          <Text style={styles.number}>{i + 1}</Text>
          <Body style={{ flex: 1 }}>{text}</Body>
        </View>
      ))}
      <View style={styles.consentBox}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consent, disabled: reading }}
          accessibilityLabel="I authorize Streetcar to read my unofficial transcript under the FERPA School-Official Authorization."
          onPress={() => !reading && setConsent((on) => !on)}
          style={styles.consent}
        >
          <View style={[styles.box, consent && styles.boxOn]}>{consent && <Text style={styles.tick}>x</Text>}</View>
          <View style={{ flex: 1 }}>
            <Body style={{ fontWeight: "600" }}>
              I authorize Streetcar to read my unofficial transcript under the FERPA School-Official Authorization.
            </Body>
            <Body muted style={{ marginTop: 4 }}>
              Your PDF is sent to Anthropic&apos;s Claude to read the courses on it. Streetcar does not store the PDF, and only the
              courses you confirm are saved. Every view is attributable.
            </Body>
          </View>
        </Pressable>
        <View style={styles.ferpa}>
          <FerpaSheet />
        </View>
      </View>
      <ErrorText>{error}</ErrorText>
      {reading ? (
        <View style={styles.reading} accessibilityRole="progressbar">
          <ActivityIndicator color={colors.ink} />
          <Body muted style={{ textAlign: "center" }}>Reading your transcript. This can take up to a minute.</Body>
        </View>
      ) : (
        <Button
          title={error ? "Try again" : "Choose your transcript PDF"}
          onPress={() => void pick()}
          disabled={!consent}
          style={[styles.big, { marginTop: 16 }]}
        />
      )}
    </BoardingFrame>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 6, fontSize: 30, lineHeight: 32, fontWeight: "900", letterSpacing: -1, color: colors.ink },
  lede: { marginTop: 8, marginBottom: 16 },
  step: { flexDirection: "row", gap: 12, alignItems: "flex-start", marginBottom: 12 },
  number: {
    width: 26,
    height: 26,
    borderRadius: 13,
    textAlign: "center",
    lineHeight: 26,
    fontSize: 13,
    fontWeight: "700",
    color: "#fff",
    backgroundColor: colors.ink,
    overflow: "hidden",
  },
  consentBox: { marginTop: 4, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.hairline, backgroundColor: "#fafafa" },
  consent: { flexDirection: "row", gap: 12 },
  ferpa: { marginLeft: 30, marginTop: 4 },
  box: { width: 22, height: 22, marginTop: 1, borderRadius: 5, borderWidth: 1.5, borderColor: colors.hairlineStrong, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tick: { color: "#fff", fontSize: 12, fontWeight: "700" },
  reading: { alignItems: "center", gap: 10, paddingVertical: 20 },
  big: { minHeight: 44 },
});
