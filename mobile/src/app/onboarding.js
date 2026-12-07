import { useEffect, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ProfilePhase } from "../components/onboarding/ProfilePhase";
import { RecordPhase } from "../components/onboarding/RecordPhase";
import { inTermOrder, termGroups } from "../components/audit/termGroups";
import { ScanPhase } from "../components/onboarding/ScanPhase";
import { STAGES } from "../components/onboarding/data";
import { TranscriptPhase } from "../components/onboarding/TranscriptPhase";
import { useTranscriptReveal } from "../components/onboarding/useTranscriptReveal";
import { ApiError, api } from "../lib/api";
import { refreshGoal, useGoal } from "../lib/useGoal";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/** A student's first session, as the website's /onboarding: the profile
 *  form, the unofficial transcript uploaded as a PDF and its courses checked
 *  and saved (SCRUM-153), those saved courses read in row by row, then the
 *  fingerprint scan.
 *  Continuing makes the fingerprint (POST /students/{id}/fingerprint) and
 *  opens the student's side. Also where "Retake fingerprint" leads.
 *  The profile form's answers are saved to the account as the student moves
 *  on (SCRUM-159), and fill the form in again when they come back. Its career
 *  goal is the goal on My Path (SCRUM-173): once saved, the goal is read again,
 *  and the scan names its role. */
export default function Onboarding() {
  const { session, updateSession } = useSession();
  const router = useRouter();
  const [phase, setPhase] = useState("profile");
  const [student, setStudent] = useState(null);
  /* what they answered on the profile form last time, to fill it in again */
  const [answers, setAnswers] = useState(null);
  /* the courses saved from the transcript: what the transcript step shows */
  const [record, setRecord] = useState(EMPTY);
  /* the reading's per-term notes and printed totals, for the transcript step (not saved) */
  const [terms, setTerms] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const profileId = session?.profileId;
  /* the goal on My Path, which the career goal sets; the fixture's role until there is one */
  const [goal] = useGoal(profileId, { role: student?.targetRole ?? "Investment Banker", company: "" });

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

  const isStudent = session?.role === "STUDENT";
  useEffect(() => {
    if (!isStudent) return undefined;
    let cancelled = false;
    api
      .onboarding()
      .then((saved) => !cancelled && setAnswers(saved))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isStudent]);

  const { shown, credits, transcriptDone, stage, scanComplete } = useTranscriptReveal({
    transcript: record,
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
            targetRole={goal.role}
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
        {phase === "profile" && (
          <ProfilePhase
            saved={answers}
            onSubmit={(given) => {
              saveAnswers(given).then((saved) => saved && refreshGoal(profileId));
              setAnswers(given);
              setPhase("record");
            }}
          />
        )}
        {phase === "record" && (
          <RecordPhase
            profileId={profileId}
            onSaved={(saved, printed) => {
              /* in term order, so each term's rows stream in together under its heading */
              setRecord(inTermOrder(saved));
              setTerms(printed);
              setPhase("transcript");
            }}
          />
        )}
        {phase === "transcript" && (
          <TranscriptPhase
            name={student?.name ?? session.displayName}
            groups={termGroups(record, terms)}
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

const EMPTY = [];

/** Saves the profile form's answers to the account (PUT /me/onboarding) without holding up the
 *  transcript step. One that does not get through is tried once more, unless the server refused
 *  it; after that it is let go quietly, and the form asks again next time. Resolves to whether
 *  the answers were saved. */
function saveAnswers(answers) {
  return api
    .saveOnboarding(answers)
    .then(() => true)
    .catch((error) => {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
      return api.saveOnboarding(answers).then(() => true);
    })
    .catch(() => false);
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48 },
});
