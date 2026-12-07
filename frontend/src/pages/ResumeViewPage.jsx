import { useParams } from "react-router-dom";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { MessageButton } from "@/components/chat/MessageButton";
import { AppShell } from "@/components/AppShell";
import { LoadError, PageHeading } from "@/components/PagePanel";
import { ResumeView } from "@/components/ResumeView";
import { useLoad } from "@/hooks/useLoad";
import { chromeFor } from "@/pages/AccountPage";
import { fetchStudentResume } from "@/services/studentService";

/** One student's resume, read-only, for an advisor, an alum who talks to them, or the student. */
export function ResumeViewPage() {
  const { studentId } = useParams();
  const { session, logout } = useAuth();
  const { data, error, reload } = useLoad(() =>
    fetchStudentResume(studentId).then((resume) => resume ?? { none: true }),
  );
  const { sections, user } = chromeFor(sessionRole(session), session, undefined);

  return (
    <AppShell sections={sections} user={user} onSignOut={logout}>
      <PageHeading title="Resume" lede="Read from the PDF the student uploaded.">
        {sessionRole(session) !== "STUDENT" && <MessageButton studentId={Number(studentId)} />}
      </PageHeading>
      <div className="mt-6 max-w-[1040px]">
        {error && <LoadError message={error} onRetry={reload} />}
        {!data && !error && <p className="text-[13.5px] text-muted-ink">Loading the resume…</p>}
        {data?.none && <p className="text-[13.5px] text-muted-ink">No resume on file for this student.</p>}
        {data && !data.none && <ResumeView resume={data} />}
      </div>
    </AppShell>
  );
}
