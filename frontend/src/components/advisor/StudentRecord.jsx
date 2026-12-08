import { CalendarPlus, FileText, Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import { StartHuddleButton } from "@/components/advisor/StartHuddleButton";
import { AlumniIcon } from "@/components/character/AlumniIcon";
import { MessageButton } from "@/components/chat/MessageButton";
import { LoadError, Panel, Pill } from "@/components/PagePanel";
import { ResumeView } from "@/components/ResumeView";
import { Button } from "@/components/ui/button";
import { useLoad } from "@/hooks/useLoad";
import { applicationStatus } from "@/lib/applicationStatus";
import { formatDate, formatDateTime, initialsOf } from "@/lib/format";
import { fetchStudentResume } from "@/services/studentService";

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** The soonest session not yet finished and not yet past, or null. */
function nextSession(appointments, now) {
  return (
    appointments
      .filter((appointment) => !appointment.endedAt && new Date(appointment.startsAt) >= now)
      .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))[0] ?? null
  );
}

/** Message, Start huddle and, when a PDF was read, Open resume: the record header's actions. */
export function RecordActions({ student }) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <MessageButton studentId={student.id} size="default" />
      <StartHuddleButton userId={student.id} />
      {student.hasResume && (
        <Button asChild className="bg-ink hover:bg-ink-2">
          <Link to={`/resumes/${student.id}`}>
            <FileText aria-hidden="true" />
            Open resume
          </Link>
        </Button>
      )}
    </div>
  );
}

/** Their ticket, the student ID card, built only from their own records. */
function TicketCard({ student, latest }) {
  const applications = student.applications ?? [];
  const offers = applications.filter((application) => application.status === "offer").length;
  const talking = student.conversations.length;
  const rows = [
    ["GPA", latest ? Number(latest.gpa).toFixed(2) : "Not on file"],
    ["Applications", `${applications.length} tracked, ${plural(offers, "offer", "offers")}`],
    ["Talking to", plural(talking, "alum", "alumni")],
  ];
  const subtitle = [latest?.major, student.classYear && `Class of ${student.classYear}`].filter(Boolean).join(" · ");

  return (
    <div role="group" aria-label="Ticket">
      <p className="eyebrow mb-2 flex items-center gap-1.5">
        <Ticket className="size-3.5" aria-hidden="true" />
        Ticket
      </p>
      <div className="overflow-hidden rounded-2xl border-2 border-ink bg-white">
        <div className="flex items-center justify-between bg-[linear-gradient(90deg,#c9ecdc,#e3dcf6,#f8d6dc,#fbe7b8)] px-4 py-2.5">
          <span className="rounded-md bg-ink px-2 py-0.5 text-[10px] font-black tracking-[0.18em] text-white italic">STREETCAR</span>
          <span className="text-[11px] font-bold tracking-[0.2em] text-ink uppercase">Student</span>
        </div>
        <div className="flex gap-4 border-t-2 border-ink p-4">
          <span className="flex h-24 w-20 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-[linear-gradient(160deg,#cfe3f7,#f6d2dc)] text-[22px] font-extrabold text-ink">
            {initialsOf(student.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[19px] leading-tight font-extrabold tracking-[-0.02em] text-ink">{student.name}</p>
            {subtitle && <p className="mt-0.5 text-[12px] text-muted-ink">{subtitle}</p>}
            <dl className="mt-2.5 divide-y divide-hairline border-t border-hairline">
              {rows.map(([label, value]) => (
                <div key={label} className="flex items-baseline gap-3 py-1.5">
                  <dt className="eyebrow w-24 shrink-0">{label}</dt>
                  <dd className="text-[12.5px] font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Name, email, class year, the goal from their latest profile, the next session, and their ticket. */
function RecordHeader({ student, latest, next }) {
  return (
    <section aria-labelledby="record-name" className="phone-card grid items-center gap-6 p-6 lg:grid-cols-[1fr_minmax(0,440px)]">
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3.5">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[#d7d2c8] text-[17px] font-bold text-[#3d3a35]">
            {initialsOf(student.name)}
          </span>
          <div className="min-w-0 leading-tight">
            <h2 id="record-name" className="text-[22px] font-extrabold tracking-[-0.02em] text-ink">{student.name}</h2>
            <p className="mt-0.5 text-[12.5px] text-muted-ink">
              {student.classYear ? `${student.email} · Class of ${student.classYear}` : student.email}
            </p>
            {latest && <p className="text-[12.5px] text-muted-ink">{latest.major}</p>}
          </div>
        </div>
        {latest && (
          <div role="group" aria-label="Goal" className="border-t border-hairline pt-3">
            <p className="eyebrow">Goal, from their latest profile</p>
            <p className="mt-1 text-[15px] font-semibold text-ink">{latest.careerGoal}</p>
          </div>
        )}
        <div role="group" aria-label="Next session" className="border-t border-hairline pt-3">
          <p className="eyebrow">Next session</p>
          <p className="mt-1 text-[15px] font-semibold text-ink tnum">{next ? formatDateTime(next.startsAt) : "None booked"}</p>
          {next?.tags?.length > 0 && <p className="text-[12.5px] text-muted-ink">{next.tags.join(", ")}</p>}
        </div>
      </div>
      <TicketCard student={student} latest={latest} />
    </section>
  );
}

/** What the student has saved as on their mind before advising, read-only, in their own words. */
function ConcernsPanel({ concerns }) {
  return (
    <Panel title="On their mind" meta={`${concerns.length} shared`}>
      {concerns.length === 0 ? (
        <p className="text-[13px] text-muted-ink">Nothing shared yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-hairline">
          {concerns.map((concern, i) => (
            <li key={`${i}-${concern.title}`} className="py-2.5 text-[13px] leading-normal text-ink-2 first:pt-0 last:pb-0">
              <b className="block font-semibold text-ink">{concern.title}.</b> {concern.detail}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Every profile they have submitted, newest first, and the way to manage them. */
function ProfilesPanel({ submissions }) {
  return (
    <Panel title="Submitted profiles" meta={`${submissions.length} on file`}>
      {submissions.length === 0 ? (
        <p className="text-[13px] text-muted-ink">No profiles submitted yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-hairline">
          {submissions.map((submission) => (
            <li key={submission.id} className="py-2.5 first:pt-0 last:pb-0">
              <div className="text-[13.5px] font-medium text-ink">
                {submission.major}: {submission.careerGoal}
              </div>
              <div className="text-[12px] text-muted-ink">
                GPA {submission.gpa} · Completed {submission.completedCourses}
              </div>
              <div className="text-[11.5px] text-muted-ink-2">Submitted {formatDateTime(submission.createdAt)}</div>
            </li>
          ))}
        </ul>
      )}
      <Link
        to="/advisor/students?tab=profiles"
        className="mt-3 inline-block text-[13px] font-semibold text-burgundy underline-offset-2 hover:underline"
      >
        Manage in Profiles
      </Link>
    </Panel>
  );
}

/** The student's tracked applications with their status. */
function ApplicationsPanel({ applications }) {
  return (
    <Panel title="Applications" meta={`${applications.length} tracked`}>
      {applications.length === 0 ? (
        <p className="text-[13px] text-muted-ink">No applications tracked yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-hairline">
          {applications.map((application) => {
            const status = applicationStatus(application.status);
            return (
              <li key={application.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="text-[13px] font-medium text-ink">
                    {application.company} · {application.roleTitle}
                  </div>
                  {application.notes && (
                    <p className="mt-0.5 line-clamp-1 text-[11.5px] text-muted-ink">{application.notes}</p>
                  )}
                </div>
                <span className="text-[11.5px] text-muted-ink tnum">{formatDate(application.appliedOn)}</span>
                <Pill tone={status.tone}>{status.label}</Pill>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** The resume read from their PDF, as the resume page lays it out, smaller. */
function PdfResume({ studentId }) {
  const { data, error, reload } = useLoad(() => fetchStudentResume(studentId).then((resume) => resume ?? { none: true }));
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <p className="text-[13px] text-muted-ink">Loading the resume…</p>;
  if (data.none) return <p className="text-[13px] text-muted-ink">No resume read from a PDF yet.</p>;
  return (
    <>
      <div className="max-h-[420px] overflow-y-auto">
        <ResumeView resume={data} compact />
      </div>
      <Button asChild className="mt-4 bg-ink hover:bg-ink-2">
        <Link to={`/resumes/${studentId}`}>
          <FileText aria-hidden="true" />
          Open resume
        </Link>
      </Button>
    </>
  );
}

function ResumePanel({ student }) {
  return (
    <Panel title="Resume" meta={student.hasResume ? "Read from their PDF" : undefined}>
      {student.hasResume ? (
        <PdfResume studentId={student.id} />
      ) : (
        <p className="text-[13px] text-muted-ink">No resume read from a PDF yet.</p>
      )}
    </Panel>
  );
}

/** Their alumni conversations, as Messages has them. */
function TalkingToPanel({ conversations }) {
  return (
    <Panel title="Talking to" meta={`${plural(conversations.length, "alum", "alumni")} · from Messages`}>
      {conversations.length === 0 ? (
        <p className="text-[13px] text-muted-ink">No alumni conversations yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {conversations.map((convo) => (
            <li key={`${convo.name}-${convo.time}`} className="flex items-start gap-2.5">
              <AlumniIcon name={convo.name} character={convo.character} size={32} />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-ink">{convo.name}</span>
                  <Pill>{convo.statusLabel}</Pill>
                </div>
                <div className="text-[11.5px] text-muted-ink">{convo.role}</div>
                <p className="mt-1 line-clamp-2 text-[12px] text-ink-2">{convo.snippet}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Every session with them, newest first, with its tags and the notes from the wrap-up. */
function SessionsPanel({ appointments, now }) {
  const sessions = [...appointments].sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt));
  const stateOf = (appointment) => {
    if (appointment.endedAt) return <Pill>Completed</Pill>;
    if (new Date(appointment.startsAt) >= now) return <Pill tone="mint">Upcoming</Pill>;
    return <Pill>Past</Pill>;
  };
  return (
    <Panel
      title="Sessions"
      meta={
        <Button asChild size="sm" className="bg-ink hover:bg-ink-2">
          <Link to="/advisor?view=sessions">
            <CalendarPlus aria-hidden="true" />
            Book a session
          </Link>
        </Button>
      }
    >
      {sessions.length === 0 ? (
        <p className="text-[13px] text-muted-ink">No sessions yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-hairline">
          {sessions.map((appointment) => (
            <li key={appointment.id} className="py-2.5 leading-tight first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-ink tnum">{formatDateTime(appointment.startsAt)}</span>
                {stateOf(appointment)}
              </div>
              {appointment.tags.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {appointment.tags.map((tag) => (
                    <Pill key={tag}>{tag}</Pill>
                  ))}
                </div>
              )}
              {appointment.notes && <p className="mt-1.5 text-[12.5px] text-ink-2">{appointment.notes}</p>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/**
 * One student's record (frames 15 to 17): the header with their ticket and next
 * session, then on their mind, profiles, applications, the resume read from
 * their PDF, who they are talking to, and their sessions.
 */
export function StudentRecord({ student, now = new Date() }) {
  const submissions = student.submissions ?? [];
  const appointments = student.appointments ?? [];
  return (
    <div className="flex flex-col gap-4">
      <RecordHeader student={student} latest={submissions[0] ?? null} next={nextSession(appointments, now)} />
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <ConcernsPanel concerns={student.concerns ?? []} />
        <ProfilesPanel submissions={submissions} />
        <ApplicationsPanel applications={student.applications ?? []} />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <ResumePanel student={student} />
        <TalkingToPanel conversations={student.conversations ?? []} />
        <SessionsPanel appointments={appointments} now={now} />
      </div>
    </div>
  );
}
