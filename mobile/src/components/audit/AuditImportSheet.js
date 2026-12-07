import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Body, Button, ErrorText, Title } from "../ui";
import { api } from "../../lib/api";
import { AUDIT_STEPS } from "./auditSteps";
import { AuditReview } from "./AuditReview";
import { colors, radius } from "../../theme";

const MAX_BYTES = 10 * 1024 * 1024;

/** The audit import, one step at a time in a sheet: get the PDF, agree, pick it, review what was read, save.
 *  `save(courses)` stores the reviewed list; `onClose` leaves the sheet from any step.
 *  Mount it only while it is open, so each opening starts at the first step. */
export function AuditImportSheet({ save, onClose }) {
  const [step, setStep] = useState("guide"); // guide, consent, reading, review, saving
  const [agreed, setAgreed] = useState(false);
  const [courses, setCourses] = useState([]);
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
    if (file.size != null && file.size > MAX_BYTES) {
      setError("That file is too large. The limit is 10 MB.");
      return;
    }
    setStep("reading");
    try {
      const result = await api.degreeAudit(file);
      setCourses(result.courses);
      setStep("review");
    } catch (e) {
      setError(e.message);
      setStep("consent");
    }
  };

  const confirm = async () => {
    setError(null);
    setStep("saving");
    try {
      await save(courses);
      onClose();
    } catch (e) {
      setError(e.message);
      setStep("review");
    }
  };

  const remove = (course) => setCourses((list) => list.filter((c) => c !== course));

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.bar}>
          <Text style={styles.stepName}>{LABELS[step]}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={colors.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {step === "guide" && (
            <>
              <Title>Get your degree audit</Title>
              <Body muted>You need your unofficial degree audit from Tulane as a PDF.</Body>
              {AUDIT_STEPS.map((text, i) => (
                <View key={text} style={styles.step}>
                  <Text style={styles.number}>{i + 1}</Text>
                  <Body style={{ flex: 1 }}>{text}</Body>
                </View>
              ))}
              <Button title="I have my PDF" onPress={() => setStep("consent")} />
            </>
          )}

          {(step === "consent" || step === "reading") && (
            <>
              <Title>Before we read it</Title>
              <Body>
                Your PDF is sent to Anthropic&apos;s Claude to read the courses on it. Streetcar does not store the PDF.
                Only the courses you confirm on the next screen are saved.
              </Body>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: agreed, disabled: step === "reading" }}
                accessibilityLabel="I agree to send my degree audit to Claude to be read"
                onPress={() => step === "consent" && setAgreed((v) => !v)}
                style={styles.consent}
              >
                <Ionicons name={agreed ? "checkbox" : "square-outline"} size={24} color={agreed ? colors.ink : colors.muted2} />
                <Body style={{ flex: 1 }}>I agree to send my degree audit to Claude to be read.</Body>
              </Pressable>
              <ErrorText>{error}</ErrorText>
              {step === "reading" ? (
                <View style={styles.reading} accessibilityRole="progressbar">
                  <ActivityIndicator color={colors.ink} />
                  <Body muted style={{ textAlign: "center" }}>
                    Reading your audit. This can take up to a minute.
                  </Body>
                </View>
              ) : (
                <Button title="Choose your PDF" onPress={() => void pick()} disabled={!agreed} />
              )}
            </>
          )}

          {(step === "review" || step === "saving") && (
            <>
              <Title>Check your courses</Title>
              <Body muted>
                {courses.length === 0
                  ? "Nothing is left to save. Close this to keep your saved courses as they are."
                  : "This is what was read from your audit. Remove anything that is not right, then save."}
              </Body>
              <AuditReview courses={courses} onRemove={remove} />
              <ErrorText>{error}</ErrorText>
              <Button
                title={courses.length === 1 ? "Save 1 course" : `Save ${courses.length} courses`}
                onPress={() => void confirm()}
                busy={step === "saving"}
                disabled={courses.length === 0}
              />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const LABELS = {
  guide: "Step 1 of 4",
  consent: "Step 2 of 4",
  reading: "Step 3 of 4",
  review: "Step 4 of 4",
  saving: "Step 4 of 4",
};

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.canvas },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, paddingBottom: 0 },
  stepName: { fontSize: 11, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2 },
  body: { padding: 16, paddingBottom: 40, gap: 14 },
  step: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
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
  consent: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    padding: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: radius,
    backgroundColor: colors.surface,
  },
  reading: { alignItems: "center", gap: 10, paddingVertical: 20 },
});
