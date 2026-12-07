import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Body, Button, Card, ErrorText, Eyebrow } from "../ui";
import { AuditReview } from "../audit/AuditReview";
import { TRANSCRIPT_STEPS } from "../audit/auditSteps";
import { api } from "../../lib/api";
import { saveCompletedCourses } from "../../lib/useCompletedCourses";
import { colors } from "../../theme";
import { FerpaSheet } from "./FerpaSheet";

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

/** Phase two: the student uploads their unofficial transcript as a PDF, agrees first, checks the
 *  courses read from it by term, and saves them (PUT /me/completed-courses). `onSaved(saved, terms)`
 *  moves on with the list the server kept and the reading's per-term notes and totals. The PDF itself
 *  is never stored. */
export function RecordPhase({ profileId, onSaved }) {
  const [step, setStep] = useState("choose"); // choose, reading, review, saving
  const [consent, setConsent] = useState(false);
  const [courses, setCourses] = useState([]);
  const [terms, setTerms] = useState([]);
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

  if (step === "review" || step === "saving") {
    return (
      <>
        <Eyebrow>Your record</Eyebrow>
        <Text accessibilityRole="header" style={styles.title}>Check your courses</Text>
        <Body muted style={{ marginTop: 6, marginBottom: 14 }}>
          {courses.length === 0
            ? "Nothing is left to save. Upload a different PDF to start again."
            : "This is what was read from your transcript. Remove anything that is not right, then save."}
        </Body>
        <Card>
          <AuditReview courses={courses} onRemove={remove} terms={terms} />
          <ErrorText>{error}</ErrorText>
          <Button
            title={courses.length === 1 ? "Save 1 course" : `Save ${courses.length} courses`}
            onPress={() => void save()}
            busy={step === "saving"}
            disabled={courses.length === 0}
            style={{ marginTop: 14 }}
          />
          <Button
            title="Upload a different PDF"
            variant="secondary"
            onPress={() => {
              setError(null);
              setStep("choose");
            }}
            disabled={step === "saving"}
            style={{ marginTop: 10 }}
          />
        </Card>
      </>
    );
  }

  const reading = step === "reading";
  return (
    <>
      <Eyebrow>Your record</Eyebrow>
      <Text accessibilityRole="header" style={styles.title}>Upload your unofficial transcript</Text>
      <Body muted style={{ marginTop: 6, marginBottom: 14 }}>
        Streetcar reads your courses from your unofficial transcript. You need it as a PDF.
      </Body>
      <Card>
        {TRANSCRIPT_STEPS.map((text, i) => (
          <View key={text} style={styles.step}>
            <Text style={styles.number}>{i + 1}</Text>
            <Body style={{ flex: 1 }}>{text}</Body>
          </View>
        ))}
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
            <Body muted style={{ marginTop: 2 }}>
              Your PDF is sent to Anthropic&apos;s Claude to read the courses on it. Streetcar does not store the
              PDF, and only the courses you confirm are saved. Every view is attributable.
            </Body>
          </View>
        </Pressable>
        <FerpaSheet />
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
            style={{ marginTop: 14 }}
          />
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 4, fontSize: 24, fontWeight: "800", letterSpacing: -0.6, color: colors.ink },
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
  consent: { flexDirection: "row", gap: 12, marginTop: 4, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.hairline, backgroundColor: "#fafafa" },
  box: { width: 18, height: 18, marginTop: 2, borderRadius: 4, borderWidth: 1, borderColor: colors.hairlineStrong, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tick: { color: "#fff", fontSize: 12, fontWeight: "700" },
  reading: { alignItems: "center", gap: 10, paddingVertical: 20 },
});
