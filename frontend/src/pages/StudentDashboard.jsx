import { useEffect, useState } from "react";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { studentSections, studentShellUser } from "@/components/student/studentNav";
import { DemoGuide } from "@/components/DemoGuide";
import { STUDENT_STEPS } from "@/data/guideSteps";
import { AdvisingMeetingCard } from "@/components/student/AdvisingMeetingCard";
import { AlumniConversationsPanel } from "@/components/student/AlumniConversationsPanel";
import { ConcernsCard } from "@/components/student/ConcernsCard";
import { CourseFitPanel } from "@/components/student/CourseFitPanel";
import { MatchHero } from "@/components/student/MatchHero";
import { PathHeader } from "@/components/student/PathHeader";
import { StrategiesCard } from "@/components/student/StrategiesCard";
import { TopFirmsCard } from "@/components/student/TopFirmsCard";
import { WeeklyActionsPanel } from "@/components/student/WeeklyActionsPanel";
import { Panel } from "@/components/PagePanel";
import { RmpLine } from "@/components/student/RmpLine";
import { useGoal } from "@/hooks/useGoal";
import { entryKey, useSchedule } from "@/hooks/useSchedule";
import { useStudentCounts } from "@/hooks/useStudentCounts";
import { fetchStudent } from "@/services/api";

/* How many Freeman alumni a firm hired, from its subtitle ("... · 5 Freeman alumni"), as the phone reads it. */
const alumniAt = (firm) => Number(/(\d+) Freeman alumni/.exec(firm.subtitle ?? "")?.[1] ?? 0);

/** A student's firms, the likeliest to take them first, as the phone's portal orders them. */
const firmsByLikelihood = (firms = []) => [...firms].sort((a, b) => alumniAt(b) - alumniAt(a));

/** The target role and the adjacent paths by current fit, best first, as the phone's path deck deals them. */
const rolesByFit = ({ targetRole, matchPercent, adjacentPaths = [] }) =>
  [{ title: targetRole, percent: matchPercent }, ...adjacentPaths.map((p) => ({ title: p.title, percent: p.fitPercent }))]
    .sort((a, b) => b.percent - a.percent)
    .map((role) => role.title);

const SELECT_CLASS = "h-10 w-full rounded-[10px] border border-hairline-strong bg-surface px-3 text-[14px] text-ink";

/** The role and company the student is aiming for, saved to GET and PUT /me/goal, as the phone's goal card. */
function GoalPanel({ student }) {
  const firms = firmsByLikelihood(student.firms);
  const { goal, setGoal, error } = useGoal({ role: student.targetRole, company: firms[0]?.name ?? "" });
  const roles = rolesByFit(student);
  const companies = firms.map((firm) => firm.name);
  // A saved choice the lists no longer offer still shows as chosen.
  const withChoice = (list, value) => (value && !list.includes(value) ? [value, ...list] : list);
  return (
    <Panel title="Your goal" className="mt-7">
      <div className="grid grid-cols-2 gap-4">
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-muted-ink">
          Target role
          <select value={goal.role} onChange={(event) => setGoal({ role: event.target.value })} className={SELECT_CLASS}>
            {withChoice(roles, goal.role).map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-muted-ink">
          Target company
          <select
            value={goal.company}
            onChange={(event) => setGoal({ company: event.target.value })}
            className={SELECT_CLASS}
          >
            {withChoice(companies, goal.company).map((company) => (
              <option key={company} value={company}>
                {company}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-2.5 text-[13.5px] text-rose">
          {error}
        </p>
      )}
    </Panel>
  );
}

/** What the student has hearted, from GET /me/schedule, as the phone's portal lists it. */
function SchedulePanel({ entries }) {
  return (
    <Panel title="Your schedule" meta={`${entries.length} saved`}>
      <ul className="flex flex-col divide-y divide-hairline">
        {entries.map((course) => (
          <li key={entryKey(course)} data-testid="schedule-row" className="py-3 leading-tight first:pt-0 last:pb-0">
            <div className="text-[14px] font-semibold text-ink">
              {course.code} · {course.title}
            </div>
            <div className="mt-1 text-[12.5px] text-muted-ink">
              {[course.instructor, course.meeting].filter(Boolean).join(" · ")}
            </div>
            {"rating" in course && <RmpLine rating={course.rating} instructor={course.instructor} />}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function StudentDashboard() {
  const { session, logout } = useAuth();
  const [student, setStudent] = useState(null);
  const [error, setError] = useState(null);
  const { counts } = useStudentCounts();
  const { entries: saved, toggle, isSaved, error: saveError } = useSchedule();

  useEffect(() => {
    let cancelled = false;
    fetchStudent(session.profileId)
      .then((data) => !cancelled && setStudent(data))
      .catch(() => !cancelled && setError("Could not load your path."));
    return () => {
      cancelled = true;
    };
  }, [session.profileId]);

  const sections = studentSections("path", counts);
  const shellUser = studentShellUser(session);

  if (error) {
    return (
      <AppShell sections={sections} user={shellUser} onSignOut={logout}>
        <p className="text-[15px] text-rose">{error}</p>
      </AppShell>
    );
  }

  if (!student) {
    return (
      <AppShell sections={sections} user={shellUser} onSignOut={logout}>
        <p className="text-[15px] text-muted-ink">Loading your path…</p>
      </AppShell>
    );
  }

  return (
    <AppShell sections={sections} user={shellUser} onSignOut={logout}>
      {/* the signed-in user's own name, as the phone greets them */}
      <PathHeader firstName={session.displayName.split(" ")[0]} />

      {/* The phone's order: the goal, the hero, then this week, the courses, the schedule, and the cards that follow them */}
      <GoalPanel student={student} />

      <div className="mt-5">
        <MatchHero
          matchPercent={student.matchPercent}
          targetRole={student.targetRole}
          matchBasis={student.matchBasis}
          matchSource={student.matchSource}
          adjacentPaths={student.adjacentPaths}
        />
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_380px] items-start gap-5">
        <div className="flex flex-col gap-5">
          <WeeklyActionsPanel actions={student.weeklyActions} />
          {saveError && (
            <p role="alert" className="text-[14px] text-rose">
              {saveError}
            </p>
          )}
          <CourseFitPanel
            courses={student.courses}
            isSaved={isSaved}
            onToggle={(course) =>
              toggle({
                code: course.code,
                title: course.title,
                credits: course.credits ?? null,
                instructor: course.instructor ?? null,
                meeting: course.meeting ?? null,
                section: course.section ?? null,
                crn: course.crn ?? null,
                rating: course.rating ?? null,
              })
            }
          />
          {saved.length > 0 && <SchedulePanel entries={saved} />}
        </div>

        <div className="flex flex-col gap-5">
          <AdvisingMeetingCard />
          <ConcernsCard concerns={student.concerns} />
          <TopFirmsCard firms={student.firms} />
          <StrategiesCard strategies={student.strategies} />
          <AlumniConversationsPanel conversations={student.conversations} />
        </div>
      </div>

      <div className="mt-8 flex justify-between border-t border-hairline pt-4 text-[12px] text-muted-ink-2">
        <span>Tulane University Pilot · New Orleans, LA</span>
        <span>FERPA opt-in · You control what is shared</span>
        <span>Student Portal · v0.4</span>
      </div>

      <DemoGuide key="student" steps={STUDENT_STEPS} intro />
    </AppShell>
  );
}
