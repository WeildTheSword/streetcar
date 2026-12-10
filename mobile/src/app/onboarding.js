import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ProfilePhase } from "../components/onboarding/ProfilePhase";
import { RecordPhase } from "../components/onboarding/RecordPhase";
import { inTermOrder, termGroups } from "../components/audit/termGroups";
import { ScanPhase } from "../components/onboarding/ScanPhase";
import { TranscriptPhase } from "../components/onboarding/TranscriptPhase";
import { useTranscriptReveal } from "../components/onboarding/useTranscriptReveal";
import { ApiError, api } from "../lib/api";
import { transcriptLine } from "../lib/ticket";
import { refreshGoal, useGoal } from "../lib/useGoal";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/** A path inside the app: one leading `/`, never `//` or `/\`, which would name another host. */
const isLocalPath = (path) => typeof path === "string" && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\");

/** Where the transcript only mode goes back to: `raw` when it is a path inside the app, else /student. */
const safeReturn = (raw) => (isLocalPath(raw) ? raw : "/student");

/** A student's first session, as the website's /onboarding, in the ALL ABOARD frame: the profile
 *  form, the unofficial transcript uploaded as a PDF and its courses checked and saved (SCRUM-153),
 *  those saved courses read in row by row, then the pastel Ticket scan. Continuing makes the ticket
 *  (POST /students/{id}/fingerprint) and opens the student's side. Also where "Reprint your ticket"
 *  leads. The profile form's answers are saved to the account as the student moves on (SCRUM-159),
 *  and fill the form in again when they come back. Its career goal is the goal on My Path
 *  (SCRUM-173): once saved, the goal is read again, and the ticket names its role.
 *
 *  `?step=transcript&return=<path>` is the transcript only mode (Update past courses): an onboarded
 *  student reads, checks and saves their transcript, then goes back to `return`. No profile, no scan. */
export default function Onboarding() {
  const { session, restoring, updateSession } = useSession();
  const router = useRouter();
  const params = useLocalSearchParams();
  const transcriptOnly = session?.onboarded === true && params.step === "transcript";
  const returnTo = safeReturn(params.return);
  const [chosen, setPhase] = useState("profile");
  /* transcript only never shows the profile form; the session may still be restoring on the first render */
  const phase = transcriptOnly && chosen === "profile" ? "record" : chosen;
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
  const line = useMemo(() => transcriptLine(record, student), [record, student]);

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

  const { shown, credits, transcriptDone } = useTranscriptReveal({
    transcript: record,
    streaming: phase === "transcript",
    scanning: false,
    stageCount: 0,
  });

  if (restoring) return null;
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

  const name = session.displayName ?? student?.name;

  if (phase === "profile") {
    return (
      <ProfilePhase
        saved={answers}
        onSubmit={(given) => {
          saveAnswers(given).then((saved) => saved && refreshGoal(profileId));
          setAnswers(given);
          setPhase("record");
        }}
      />
    );
  }

  if (phase === "record") {
    return (
      <RecordPhase
        profileId={profileId}
        onSaved={(saved, printed) => {
          if (transcriptOnly) {
            router.replace(returnTo);
            return;
          }
          /* in term order, so each term's rows stream in together under its heading */
          setRecord(inTermOrder(saved));
          setTerms(printed);
          setPhase("transcript");
        }}
      />
    );
  }

  if (phase === "scan") {
    return (
      <ScanPhase
        name={name}
        program={answers?.major}
        classOf={answers?.expectedGraduation}
        transcriptLine={line}
        path={goal.role}
        percent={student?.matchPercent}
        busy={busy}
        error={error}
        onContinue={finish}
      />
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView contentContainerStyle={styles.content}>
        <TranscriptPhase
          name={student?.name ?? session.displayName}
          groups={termGroups(record, terms)}
          shown={shown}
          credits={credits}
          done={transcriptDone}
          onNext={() => setPhase("scan")}
        />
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
