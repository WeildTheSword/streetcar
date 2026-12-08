import { useContext } from "react";
import { Link } from "react-router-dom";
import { Ticket } from "lucide-react";
import { ViewHeader } from "./AccountPanelContext";
import { AuthContext } from "@/auth/authContext";
import { LoadError } from "@/components/PagePanel";
import { ALUMNI_DETAIL, COHORT_DETAIL, TicketFront } from "@/components/ticket/TicketCard";
import { useCharacter } from "@/hooks/useCharacter";
import { useLoad } from "@/hooks/useLoad";
import { creditsLabel, earnedCredits } from "@/lib/pastCourses";
import { termGpa } from "@/lib/termGroups";
import { fetchStudent } from "@/services/api";
import { fetchCompletedCourses, fetchOnboarding } from "@/services/studentService";

/* the answers the profile step asks for, by the label it asks them under */
const ANSWERS = [
  ["major", "Major / program"],
  ["expectedGraduation", "Expected graduation"],
  ["careerGoal", "Where do you want to end up?"],
];

/** The transcript line: the saved courses' credits, and the GPA they give, or the profile's. */
function transcriptLine(courses, student) {
  const credits = earnedCredits(courses);
  const gpa = termGpa(courses) ?? (student.gpa != null ? Number(student.gpa) : null);
  return [credits > 0 ? creditsLabel(credits) : null, gpa != null ? `GPA ${gpa.toFixed(2)}` : null]
    .filter(Boolean)
    .join(" · ");
}

/** Everything the record shows; the answers and the courses are extras that may fail on their own. */
const loadRecord = (profileId) =>
  Promise.all([
    fetchStudent(profileId),
    Promise.resolve()
      .then(() => fetchOnboarding())
      .catch(() => null),
    Promise.resolve()
      .then(() => fetchCompletedCourses())
      .then((courses) => (Array.isArray(courses) ? courses : []))
      .catch(() => []),
  ]).then(([student, answers, courses]) => ({ student, answers: answers ?? null, courses }));

/**
 * Your record (frame 46): the student's ticket itself, the card the
 * onboarding scan printed, with their major, year, GPA and match; the
 * strongest path and why; Reprint your ticket, which runs onboarding again;
 * and the answers they gave it. The transcript table is not here.
 */
export function RecordView({ onBack }) {
  const session = useContext(AuthContext)?.session;
  const character = useCharacter();
  const { data, error, reload } = useLoad(() => loadRecord(session?.profileId));
  const student = data?.student;
  const answers = data?.answers;

  return (
    <>
      <ViewHeader title="Your record." onBack={onBack} />
      <div className="px-6 py-6">
        {error && <LoadError message={error} onRetry={reload} />}
        {!data && !error && <p className="text-[13.5px] text-muted-ink">Loading your record.</p>}
        {student && (
          <div className="flex flex-col gap-5">
            <section aria-label="Your ticket">
              <div className="mb-2.5 flex items-baseline justify-between">
                <p className="eyebrow">Your ticket</p>
                <p className="text-[12px] text-muted-ink">No. 0003</p>
              </div>
              <TicketFront
                name={session?.displayName ?? student.name}
                program={[answers?.major ?? student.major, student.year, answers?.expectedGraduation]
                  .filter(Boolean)
                  .join(" · ")}
                character={character}
                rows={[
                  { label: "Transcript", value: transcriptLine(data.courses, student) },
                  { label: "Cohort", value: COHORT_DETAIL },
                  { label: "Alumni", value: ALUMNI_DETAIL },
                  { label: "Path", value: `${student.targetRole} · ${student.matchPercent}%` },
                ]}
              />
            </section>

            <section aria-label="Strongest path">
              <p className="text-[15px] font-semibold text-ink">
                Strongest path: {student.targetRole}, {student.matchPercent}%
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{student.matchBasis}</p>
            </section>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/onboarding"
                className="inline-flex h-9 w-fit items-center gap-2 rounded-lg bg-ink px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-ink-2"
              >
                <Ticket className="size-4" aria-hidden="true" />
                Reprint your ticket
              </Link>
              <p className="max-w-[200px] text-[12.5px] leading-snug text-muted-ink">
                Runs onboarding again: profile, transcript, scan.
              </p>
            </div>

            <section aria-labelledby="record-answers">
              <div className="flex items-baseline justify-between">
                <h3 id="record-answers" className="eyebrow">
                  Your onboarding answers
                </h3>
                <Link
                  to="/onboarding"
                  aria-label="Edit your onboarding answers"
                  className="text-[13px] font-semibold text-burgundy hover:underline"
                >
                  Edit
                </Link>
              </div>
              {answers ? (
                <dl className="mt-2">
                  {ANSWERS.map(([key, label]) => (
                    <div key={key} className="flex gap-4 border-b border-hairline py-2.5">
                      <dt className="w-[150px] shrink-0 text-[11px] font-semibold tracking-[0.13em] text-muted-ink-2 uppercase">
                        {label}
                      </dt>
                      <dd className="text-[14px] text-ink">{answers[key] || "Not answered"}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-2 text-[13px] text-muted-ink">No answers saved yet.</p>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}
