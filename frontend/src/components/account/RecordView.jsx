import { useContext } from "react";
import { Link } from "react-router-dom";
import { Ticket } from "lucide-react";
import { ViewHeader } from "./AccountPanelContext";
import { AuthContext } from "@/auth/authContext";
import { LoadError } from "@/components/PagePanel";
import { TicketFront } from "@/components/ticket/TicketCard";
import { useCharacter } from "@/hooks/useCharacter";
import { useLoad } from "@/hooks/useLoad";
import { pathFor } from "@/lib/paths";
import { creditsLabel, earnedCredits } from "@/lib/pastCourses";
import { termGpa } from "@/lib/termGroups";
import { fetchStudent } from "@/services/api";
import { fetchCompletedCourses, fetchGoal, fetchOnboarding } from "@/services/studentService";

/* the answers the profile step asks for, by the label it asks them under */
const ANSWERS = [
  ["major", "Major / program"],
  ["expectedGraduation", "Expected graduation"],
  ["careerGoal", "Where do you want to end up?"],
];

/**
 * The transcript line, from the student's own saved courses only: their credits and the GPA their
 * graded ones give. Null courses means they could not be read.
 */
function transcriptLine(courses) {
  if (courses == null) return "Could not load your courses";
  const credits = earnedCredits(courses);
  const gpa = termGpa(courses);
  const line = [credits > 0 ? creditsLabel(credits) : null, gpa != null ? `GPA ${gpa.toFixed(2)}` : null]
    .filter(Boolean)
    .join(" · ");
  return line || "No graded courses yet";
}

/**
 * Everything the record shows; the answers, the courses and the goal are extras that may fail on their
 * own. The goal is GET /me/goal, the one useGoal reads for My Path, read here with the rest so the card
 * never shows an empty path while it loads.
 */
const loadRecord = (profileId) =>
  Promise.all([
    fetchStudent(profileId),
    Promise.resolve()
      .then(() => fetchOnboarding())
      .catch(() => null),
    Promise.resolve()
      .then(() => fetchCompletedCourses())
      .then((courses) => (Array.isArray(courses) ? courses : []))
      .catch(() => null),
    Promise.resolve()
      .then(() => fetchGoal())
      .then((goal) => goal?.targetRole || null)
      .catch(() => null),
  ]).then(([student, answers, courses, role]) => ({ student, answers: answers ?? null, courses, role }));

/**
 * Your record (frame 46): the student's ticket itself, the card the
 * onboarding scan printed, with their major, graduation, GPA and the fit of
 * the path they chose (only their own figures, no sample cohort, alumni, year
 * or GPA); that path and why, as My Path's hero and deck show it;
 * Reprint your ticket, which runs onboarding again; and the answers they
 * gave it. The transcript table is not here.
 */
export function RecordView({ onBack }) {
  const session = useContext(AuthContext)?.session;
  const character = useCharacter();
  const { data, error, reload } = useLoad(() => loadRecord(session?.profileId));
  const student = data?.student;
  const answers = data?.answers;
  const role = data?.role ?? null;
  const path = student && role ? pathFor(student, role) : null;

  return (
    <>
      <ViewHeader title="Your record." onBack={onBack} />
      <div className="px-6 py-6">
        {error && <LoadError message={error} onRetry={reload} />}
        {!data && !error && <p className="text-[13.5px] text-muted-ink">Loading your record.</p>}
        {student && (
          <div className="flex flex-col gap-5">
            <section aria-label="Your ticket">
              <p className="eyebrow mb-2.5">Your ticket</p>
              <TicketFront
                name={session?.displayName ?? student.name}
                program={[answers?.major, answers?.expectedGraduation].filter(Boolean).join(" · ")}
                character={character}
                rows={[
                  { label: "Transcript", value: transcriptLine(data.courses) },
                  { label: "Path", value: path ? `${role} · ${path.percent}%` : "Not chosen yet" },
                ]}
              />
            </section>

            <section aria-label="Your path">
              {path ? (
                <>
                  <p className="text-[15px] font-semibold text-ink">
                    Your path: {role}, {path.percent}%
                  </p>
                  {path.body && <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{path.body}</p>}
                </>
              ) : (
                <p className="text-[13.5px] text-muted-ink">You have not chosen a path yet. Pick one on My Path.</p>
              )}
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
