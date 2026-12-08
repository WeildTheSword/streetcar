import { useContext } from "react";
import { Link } from "react-router-dom";
import { ViewHeader } from "./AccountPanelContext";
import { AuthContext } from "@/auth/authContext";
import { LoadError, StatTile } from "@/components/PagePanel";
import { useLoad } from "@/hooks/useLoad";
import { fetchStudent } from "@/services/api";

/**
 * Your record, for now the fingerprint's summary without the transcript:
 * major, year, GPA, match, and the target role with its basis, with the
 * fingerprint page's retake. Task 6 replaces the body with the ticket, its
 * reprint and the onboarding answers.
 */
export function RecordView({ onBack }) {
  const session = useContext(AuthContext)?.session;
  const { data: student, error, reload } = useLoad(() => fetchStudent(session?.profileId));

  return (
    <>
      <ViewHeader title="Your record." onBack={onBack} />
      <div className="px-6 py-6">
        {error && <LoadError message={error} onRetry={reload} />}
        {!student && !error && <p className="text-[13.5px] text-muted-ink">Loading your record.</p>}
        {student && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <StatTile label="Major" value={student.major} />
              <StatTile label="Year" value={student.year} />
              <StatTile label="GPA" value={Number(student.gpa).toFixed(2)} />
              <StatTile label="Match" value={`${student.matchPercent}%`} hint={student.targetRole} />
            </div>
            <section aria-label="Target role" className="phone-card p-4">
              <p className="eyebrow">Target role</p>
              <p className="mt-1 text-[15px] font-semibold text-ink">{student.targetRole}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{student.matchBasis}</p>
            </section>
            <Link
              to="/onboarding"
              className="inline-flex h-9 w-fit items-center rounded-lg bg-ink px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-ink-2"
            >
              Retake fingerprint
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
