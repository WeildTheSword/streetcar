import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ProfilePhase } from "../components/onboarding/ProfilePhase";
import { ScanPhase } from "../components/onboarding/ScanPhase";
import { STAGES } from "../components/onboarding/data";
import { TranscriptPhase } from "../components/onboarding/TranscriptPhase";
import { useTranscriptReveal } from "../components/onboarding/useTranscriptReveal";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/** A student's first session, as the website's /onboarding: the profile
 *  form, the transcript read in row by row, then the fingerprint scan.
 *  Continuing makes the fingerprint (POST /students/{id}/fingerprint) and
 *  opens the student's side. Also where "Retake fingerprint" leads. */
export default function Onboarding() {
  const { session, updateSession } = useSession();
  const router = useRouter();
  const [phase, setPhase] = useState("profile");
  const [student, setStudent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const profileId = session?.profileId;

  useEffect(() => {
    if (!profileId) return undefined;
    let cancelled = false;
    api
      .student(profileId)
      .then((data) => !cancelled && setStudent(data))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  const transcript = useMemo(() => student?.transcript ?? [], [student]);
  const { shown, credits, transcriptDone, stage, scanComplete } = useTranscriptReveal({
    transcript,
    streaming: phase === "transcript",
    scanning: phase === "scan",
    stageCount: STAGES.length,
  });

  if (!session) return <Redirect href="/" />;
  if (session.role !== "STUDENT") return <Redirect href="/" />;
  /* the character comes first (SCRUM-150) */
  if (session.hasCharacter === false) return <Redirect href="/character" />;

  async function finish() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.completeFingerprint(profileId);
      await updateSession({ onboarded: true });
      router.replace("/student");
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  const firstName = session.displayName?.split(" ")[0] ?? "there";

  if (phase === "scan") {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <ScanPhase
            firstName={firstName}
            targetRole={student?.targetRole ?? "Investment Banker"}
            matchPercent={student?.matchPercent}
            stage={stage}
            complete={scanComplete}
            busy={busy}
            error={error}
            onContinue={finish}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {phase === "profile" ? (
          <ProfilePhase onSubmit={() => setPhase("transcript")} />
        ) : (
          <TranscriptPhase
            name={student?.name ?? session.displayName}
            shown={shown}
            credits={credits}
            done={transcriptDone}
            onNext={() => setPhase("scan")}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48 },
});
