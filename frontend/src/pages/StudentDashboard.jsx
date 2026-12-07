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
import { useStudentCounts } from "@/hooks/useStudentCounts";
import { fetchStudent } from "@/services/api";

export function StudentDashboard() {
  const { session, logout, restartDemo } = useAuth();
  const [student, setStudent] = useState(null);
  const [error, setError] = useState(null);
  const { counts } = useStudentCounts();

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
      <AppShell sections={sections} user={shellUser} onSignOut={logout} onRestart={restartDemo}>
        <p className="text-[15px] text-rose">{error}</p>
      </AppShell>
    );
  }

  if (!student) {
    return (
      <AppShell sections={sections} user={shellUser} onSignOut={logout} onRestart={restartDemo}>
        <p className="text-[15px] text-muted-ink">Loading your path…</p>
      </AppShell>
    );
  }

  return (
    <AppShell sections={sections} user={shellUser} onSignOut={logout} onRestart={restartDemo}>
      <PathHeader firstName={student.name.split(" ")[0]} />

      {/* The phone's order: the hero, then this week, the courses, and the cards that follow them */}
      <div className="mt-7">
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
          <CourseFitPanel courses={student.courses} />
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

      <DemoGuide key="student" steps={STUDENT_STEPS} />
    </AppShell>
  );
}
