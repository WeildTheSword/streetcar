import { ChevronLeft } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { MessageButton } from "@/components/chat/MessageButton";
import { AppShell } from "@/components/AppShell";
import { advisorSections } from "@/components/advisor/advisorNav";
import { alumniSections } from "@/components/alumni/alumniNav";
import { studentSections } from "@/components/student/studentNav";
import { Panel } from "@/components/PagePanel";
import { ResumeView } from "@/components/ResumeView";
import { Button } from "@/components/ui/button";
import { useLoad } from "@/hooks/useLoad";
import { chromeFor } from "@/pages/AccountPage";
import { fetchStudentResume } from "@/services/studentService";

/** Which place the sidebar lights: Resume for the student, Students for an advisor, Messages for an alum. */
function sectionsFor(role) {
  if (role === "STUDENT") return studentSections("resume");
  if (role === "ADVISOR") return advisorSections("students");
  return alumniSections("messages");
}

/** The line under RESUME.: whose PDF it was read from, by first name once the resume has one. */
function heroLine(name) {
  const first = (name ?? "").trim().split(/\s+/)[0];
  return `READ FROM THE PDF ${first ? first.toUpperCase() : "THE STUDENT"} UPLOADED.`;
}

/** One of the page's states, as a card with its label. */
function StateCard({ label, children }) {
  return (
    <Panel title={label}>
      <div className="flex items-center gap-3">{children}</div>
    </Panel>
  );
}

/**
 * One student's resume, read-only, for an advisor, any alum (no conversation needed), or the student. Others get a
 * Message button; opened from a thread (?from=<conversationId>), it links back to that thread.
 */
export function ResumeViewPage() {
  const { studentId } = useParams();
  const [params] = useSearchParams();
  const from = params.get("from");
  const { session, logout } = useAuth();
  const role = sessionRole(session);
  const { data, error, reload } = useLoad(() =>
    fetchStudentResume(studentId)
      .then((resume) => resume ?? { none: true })
      .catch((err) => {
        if (err?.status === 403) return { refused: err.message };
        throw err;
      }),
  );
  const { user } = chromeFor(role, session, undefined);
  const resume = data && !data.none && !data.refused ? data : null;

  return (
    <AppShell sections={sectionsFor(role)} user={user} onSignOut={logout}>
      <header className="border-b-2 border-ink pb-7">
        <h1 className="text-[64px] leading-[0.9] font-black tracking-[-0.045em] text-ink md:text-[84px]">RESUME.</h1>
        <p className="mt-3 text-[22px] leading-tight font-black tracking-[-0.03em] text-ink md:text-[28px]">
          {heroLine(resume?.header?.name)}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          {from && (
            <Link to={`/messages/${from}`} className="text-[13px] font-semibold text-burgundy hover:underline">
              Back to thread
            </Link>
          )}
          {role === "STUDENT" ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/student/resume">
                <ChevronLeft className="size-3.5" />
                Back to Resume
              </Link>
            </Button>
          ) : (
            <MessageButton studentId={Number(studentId)} />
          )}
        </div>
      </header>

      <div className="mt-6 flex max-w-[1040px] flex-col gap-4">
        {!data && !error && (
          <StateCard label="Loading">
            <p className="text-[14px] text-muted-ink">Loading the resume…</p>
          </StateCard>
        )}
        {data?.none && (
          <StateCard label="No resume on file">
            <p className="text-[14px] text-muted-ink">No resume on file for this student.</p>
          </StateCard>
        )}
        {(data?.refused || error) && (
          <StateCard label={data?.refused ? "Refused" : "Could not load"}>
            <p role="alert" className="text-[14px] text-rose">{data?.refused ?? error}</p>
            <Button type="button" variant="outline" onClick={reload} className="h-8 text-[13px]">
              Try again
            </Button>
          </StateCard>
        )}
        {resume && <ResumeView resume={resume} />}
      </div>
    </AppShell>
  );
}
