import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { studentSections, studentShellUser } from "@/components/student/studentNav";
import { DemoGuide } from "@/components/DemoGuide";
import { AdvisingMeetingCard } from "@/components/student/AdvisingMeetingCard";
import { AdvisingSessionsSection } from "@/components/student/AdvisingSessionsSection";
import { AlumniTeaser } from "@/components/student/AlumniTeaser";
import { HeroSection } from "@/components/student/HeroSection";
import { PeopleColumn } from "@/components/student/PeopleColumn";
import { PlanColumn } from "@/components/student/PlanColumn";
import { useGoal } from "@/hooks/useGoal";
import { useStudentCounts } from "@/hooks/useStudentCounts";
import { dealPaths, firmsByLikelihood, retitleTarget } from "@/lib/paths";
import { PLANNING_TERM } from "@/lib/terms";
import { fetchStudent } from "@/services/api";
import { fetchMyAppointments, fetchOnboarding } from "@/services/studentService";

/* how many steps Dawn's student tour has, past her introduction */
const TOUR_STEPS = 4;
/* the step Courses shows (`/student/courses?tour=2`), so My Path never opens at it */
const COURSES_STEP = 2;

/**
 * Dawn's student tour (frame 23, checklist rows 53 and 54). Steps 1, 3 and 4
 * are on My Path; step 2 is on Courses, so step 1's Next goes there, and
 * Courses sends the reader back to `?tour=3`. Step 2 stays in the list so the
 * count reads the same on both pages, and Back from step 3 reaches it here.
 */
const studentTour = ({ percent, role }) => [
  {
    title: "The match score, and its alternatives",
    target: "hero",
    body: `${percent}% to ${role}, but the adjacent paths sit right beside it. You see a ranked set of options, never a single verdict.`,
    href: "/student/courses?tour=2",
  },
  {
    title: "Courses ranked by fit",
    target: "courses",
    body: `Recommended for you: the ${PLANNING_TERM.name} courses that move your ${percent}% most, best fit first. Heart one to put it in your plan.`,
  },
  {
    title: "The advisor is already in the loop",
    target: "sessions",
    body: "Your sessions with your advisor run off this same record. You walk in and the conversation starts at the real problem instead of the catch-up.",
  },
  {
    title: "Now switch sides",
    target: "account",
    body: "Open your account at the bottom of the sidebar and sign out, then sign back in as your advisor to see what the advisor gets.",
  },
];

/** The fit for the student's goal: its card's in the roles deck, or the target's for a role the deck does not deal. */
const fitFor = (student, role) => {
  const cards = retitleTarget(dealPaths(student), role);
  return (cards.find((card) => card.title === role) ?? cards.find((card) => card.target))?.percent ?? student.matchPercent;
};

/** Each role's fit by name, best first, for the goal's role list. */
const roleFits = (student) => Object.fromEntries(dealPaths(student).map((card) => [card.title, card.percent]));

/** A My Path tour step asked for by the address (`?tour=3`), or undefined. Step 2 is Courses', so it is ignored here. */
const tourStep = (search) => {
  const step = Number(new URLSearchParams(search).get("tour"));
  return Number.isInteger(step) && step >= 1 && step <= TOUR_STEPS && step !== COURSES_STEP ? step : undefined;
};

/**
 * My Path (frames 16 to 22): the meeting pill, the hero, Plan and People,
 * Advising sessions (`#sessions`), the alumni teaser and the footer.
 */
export function StudentDashboard() {
  const { session, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [student, setStudent] = useState(null);
  const [error, setError] = useState(null);
  const [appointments, setAppointments] = useState(null);
  const [appointmentsError, setAppointmentsError] = useState(null);
  const [graduation, setGraduation] = useState(null);
  /* which goal list is open, held here so the hero's Change and Plan open the same one */
  const [picking, setPicking] = useState(null);
  /* the tour step the address asked for, read once: the address then forgets it */
  const [tourStart] = useState(() => tourStep(location.search));
  const [home] = useState(location.pathname);
  const { counts } = useStudentCounts();
  const { goal, setGoal, error: goalError } = useGoal({
    role: student?.targetRole ?? "",
    company: firmsByLikelihood(student?.firms)[0]?.name ?? "",
  });

  useEffect(() => {
    let cancelled = false;
    fetchStudent(session.profileId)
      .then((data) => !cancelled && setStudent(data))
      .catch(() => !cancelled && setError("Could not load your path."));
    return () => {
      cancelled = true;
    };
  }, [session.profileId]);

  // One read of the appointments, for the pill and Advising sessions both.
  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => fetchMyAppointments())
      .then((list) => !cancelled && setAppointments(list ?? []))
      .catch(
        (failure) =>
          !cancelled && setAppointmentsError(failure?.message || "Unable to load your appointments. Please try again."),
      );
    return () => {
      cancelled = true;
    };
  }, []);

  // The expected graduation from onboarding, for Plan's weeks to graduation.
  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => fetchOnboarding())
      .then((answers) => !cancelled && setGraduation(answers?.expectedGraduation ?? null))
      .catch(() => {
        // Without it Plan shows the date alone.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // `?tour=` opens Dawn at that step once; the address drops it so a reload does not reopen her.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (location.pathname !== home || !params.has("tour")) return;
    params.delete("tour");
    const query = params.toString();
    navigate({ pathname: location.pathname, search: query ? `?${query}` : "", hash: location.hash }, { replace: true });
  }, [home, location.pathname, location.search, location.hash, navigate]);

  // `/student#sessions` (the old Appointments address) lands on Advising sessions.
  const loaded = student !== null;
  useEffect(() => {
    if (loaded && location.hash === "#sessions") {
      document.getElementById("sessions")?.scrollIntoView({ block: "start" });
    }
  }, [loaded, location.hash]);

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

  const percent = fitFor(student, goal.role);
  const fits = roleFits(student);

  return (
    <AppShell sections={sections} user={shellUser} onSignOut={logout}>
      {/* the next advising meeting leads the page (SCRUM-204), with All sessions down to #sessions */}
      <AdvisingMeetingCard className="mb-6" appointments={appointments} />

      <HeroSection
        firstName={session.displayName.split(" ")[0]}
        percent={percent}
        role={goal.role}
        company={goal.company}
        portal={student}
        onChangeGoal={() => setPicking("role")}
      />

      <div className="mt-2 grid items-start gap-6 border-t-2 border-ink pt-8 lg:grid-cols-2">
        <PlanColumn
          goal={goal}
          roles={Object.keys(fits)}
          fits={fits}
          companies={firmsByLikelihood(student.firms).map((firm) => firm.name)}
          onGoalChange={setGoal}
          goalError={goalError}
          picking={picking}
          onPickingChange={setPicking}
          actions={student.weeklyActions ?? []}
          graduation={graduation}
        />
        <PeopleColumn concerns={student.concerns} />
      </div>

      <div className="mt-12 border-t-2 border-ink pt-8">
        <AdvisingSessionsSection appointments={appointments} error={appointmentsError} />
      </div>

      <div className="mt-12">
        <AlumniTeaser />
      </div>

      <div className="mt-8 flex justify-between border-t border-hairline pt-4 text-[12px] text-muted-ink-2">
        <span>Tulane University Pilot · New Orleans, LA</span>
        <span>FERPA opt-in · You control what is shared</span>
        <span>Student Portal · v0.4</span>
      </div>

      <DemoGuide key="student" steps={studentTour({ percent, role: goal.role })} intro startAt={tourStart} />
    </AppShell>
  );
}
