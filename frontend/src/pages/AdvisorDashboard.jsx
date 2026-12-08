import { useEffect, useState } from "react";
import { BookUser } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { DemoGuide } from "@/components/DemoGuide";
import { Huddle } from "@/components/Huddle";
import { AlumniRadar } from "@/components/advisor/AlumniRadar";
import { advisorSections, advisorShellUser } from "@/components/advisor/advisorNav";
import { NextUpCard, PrepSheet } from "@/components/advisor/PrepSheet";
import { NextMeetingPill, TodayStrip } from "@/components/advisor/TodayStrip";
import { WrapUpDialog } from "@/components/advisor/WrapUpDialog";
import { MessageButton } from "@/components/chat/MessageButton";
import { ActivityList } from "@/pages/AdvisorLogsPage";
import { useNow } from "@/hooks/useNow";
import { clockTime, firstNameOf } from "@/lib/advisingMeeting";
import { isOver } from "@/lib/countdown";
import { fetchAdvisorDashboard } from "@/services/api";
import { fetchAppointments, fetchLogs, fetchStudentAccount } from "@/services/advisorService";

const SECTIONS = advisorSections("today");

/* Steps 2 and 3 of Dawn's walkthrough of Today. */
const LATER_STEPS = [
  {
    title: "What the student is actually worried about",
    target: "concerns",
    body: "On the prep sheet, in the student's own words from My Path. The session starts at the real problem instead of the catch-up.",
  },
  {
    title: "Alumni radar",
    target: "radar",
    body: "Recent alumni role changes matched against open student tracks, with an intro ready to draft. This is the network working without anyone remembering to check it.",
  },
];

/**
 * Dawn's walkthrough of Today (frame 07): her introduction, then three steps.
 * Step 1 names the signed-in advisor and the real next meeting (its time and
 * the student's first name), or speaks generally when no meeting is still to come.
 */
function todaySteps(advisorFirst, next) {
  const card = next
    ? `the card for the ${clockTime(new Date(next.startsAt))} is ready: ${firstNameOf(next.studentName)}'s goal, fit and agenda`
    : "the card for the next meeting is ready: the student's goal, fit and agenda";
  return [
    {
      title: "Whoever is next, already briefed",
      target: "next-up",
      body: `${advisorFirst} opens Today and ${card}. When the meeting ends, it moves on to the next student by itself.`,
    },
    ...LATER_STEPS,
  ];
}

const WORDS = ["NO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN"];
const countWord = (n) => WORDS[n] ?? String(n);
const sessions = (n) => `${countWord(n)} SESSION${n === 1 ? "" : "S"}`;

/** MORNING before noon, AFTERNOON until five, EVENING after. */
function greeting(now) {
  const hour = new Date(now).getHours();
  if (hour < 12) return "MORNING";
  if (hour < 17) return "AFTERNOON";
  return "EVENING";
}

const byStart = (a, b) => new Date(a.startsAt) - new Date(b.startsAt);

/**
 * The advisor's Today (frames 03 to 10): the hero greeting, the next meeting
 * as a pill (the huddle once it is under way, with Finish meeting), the strip
 * of every session today, the Next up card and the prep sheet built from the
 * next student's own records, the latest activity and the alumni radar. After
 * the wrap-up the pill, strip and prep sheet move on to the next meeting.
 */
export function AdvisorDashboard() {
  const { session, logout } = useAuth();
  const now = useNow(1000);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [round, setRound] = useState(0);
  const [logs, setLogs] = useState(null);
  const [record, setRecord] = useState({ studentId: null, account: null, error: null });
  const [live, setLive] = useState(null);
  const [adopt, setAdopt] = useState(null);
  const [wrapping, setWrapping] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAdvisorDashboard(session.profileId), fetchAppointments()])
      .then(([dashboard, board]) => !cancelled && setData({ dashboard, board: board ?? [] }))
      .catch(() => !cancelled && setError("Could not load Today."));
    return () => {
      cancelled = true;
    };
  }, [session.profileId, round]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(fetchLogs)
      .then((entries) => !cancelled && setLogs(entries ?? []))
      .catch(() => !cancelled && setLogs([]));
    return () => {
      cancelled = true;
    };
  }, []);

  // Today's sessions are the board's entries the dashboard schedules today: students only, never an alum's huddle.
  const scheduled = new Set((data?.dashboard?.schedule ?? []).map((a) => String(a.id)));
  const liveId = live?.appointmentId ?? null;
  const todays = (data?.board ?? [])
    .filter((a) => scheduled.has(String(a.id)))
    .sort(byStart)
    .map((a) => ({ ...a, done: Boolean(a.endedAt) || (a.id !== liveId && isOver(new Date(a.startsAt), now)) }));
  // A huddle read can lag the board: one whose meeting has ended never takes the focus back.
  const focus = todays.find((a) => a.id === liveId && !a.endedAt) ?? todays.find((a) => !a.done) ?? null;
  const underWay = Boolean(focus && focus.id === liveId);
  const focusStudentId = focus?.studentId ?? null;

  useEffect(() => {
    if (focusStudentId == null) return undefined;
    let cancelled = false;
    Promise.resolve(focusStudentId)
      .then(fetchStudentAccount)
      .then((account) => !cancelled && setRecord({ studentId: focusStudentId, account, error: null }))
      .catch(
        (failure) =>
          !cancelled &&
          setRecord({ studentId: focusStudentId, account: null, error: failure?.message || "Could not load the record." }),
      );
    return () => {
      cancelled = true;
    };
  }, [focusStudentId]);

  const shellUser = advisorShellUser(session);

  if (error || !data) {
    return (
      <AppShell sections={SECTIONS} user={shellUser} onSignOut={logout}>
        {error ? (
          <p role="alert" className="text-[15px] text-rose">{error}</p>
        ) : (
          <p className="text-[15px] text-muted-ink">Loading Today…</p>
        )}
      </AppShell>
    );
  }

  const account = record.studentId === focusStudentId ? record.account : null;
  const accountError = record.studentId === focusStudentId ? record.error : null;
  const first = focus ? firstNameOf(focus.studentName).toUpperCase() : null;
  const doneCount = todays.filter((a) => a.done).length;
  const left = todays.length - doneCount;
  let line = "NO SESSIONS TODAY.";
  if (underWay) line = `${first} IS WITH YOU RIGHT NOW.`;
  else if (focus) line = `${doneCount === 0 ? `${sessions(todays.length)} TODAY` : `${sessions(left)} LEFT`}. ${first} IS NEXT.`;
  else if (todays.length > 0) line = "ALL DONE FOR TODAY.";

  /* a huddle just started: show it now, and read the day again for the session it booked */
  function started(huddle) {
    setAdopt({ huddle });
    setRound((n) => n + 1);
  }

  function finishFor(huddle) {
    const appointment = data.board.find((a) => a.id === huddle.appointmentId) ?? {
      id: huddle.appointmentId,
      studentId: huddle.with.id,
      studentName: huddle.with.name,
      startsAt: huddle.startsAt,
      tags: [],
    };
    setWrapping(appointment);
  }

  /* the wrap-up is saved: the huddle is over, and the day moves on without waiting for a read */
  function finished({ finished: done, next }) {
    setWrapping(null);
    setAdopt({ huddle: null });
    setLive(null);
    setData((current) => ({
      ...current,
      board: [...current.board.map((a) => (a.id === done.id ? { ...a, ...done } : a)), ...(next ? [next] : [])],
    }));
  }

  const nextAfterWrap = wrapping
    ? todays.find((a) => a.id !== wrapping.id && !a.done && new Date(a.startsAt) >= new Date(wrapping.startsAt))
    : null;

  return (
    <AppShell sections={SECTIONS} user={shellUser} onSignOut={logout}>
      <Huddle variant="pill" onFinish={finishFor} onChange={setLive} adopt={adopt} />
      {!live && focus && <NextMeetingPill appointment={focus} now={now} />}

      <div className="mt-3">
        <TodayStrip sessions={todays} nextId={focus?.id ?? null} liveId={liveId} onStarted={started} />
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_450px]">
        <section aria-label="Today">
          <h1 className="text-[64px] leading-[0.9] font-black tracking-[-0.045em] text-ink md:text-[96px]">
            <span className="block">{greeting(now)},</span>{" "}
            <span className="block">{firstNameOf(session.displayName).toUpperCase()}.</span>
          </h1>
          <p className="mt-6 max-w-[520px] text-[26px] leading-[1.05] font-black tracking-[-0.03em] text-ink md:text-[34px]">
            {line}
          </p>
          <p className="mt-3 text-[15px] text-muted-ink">
            Caseload <b className="font-semibold text-ink">{data.dashboard?.advisor?.studentCount ?? 0} students</b>
          </p>
          {focus && (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                to={`/advisor/students?student=${focus.studentId}`}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-4 text-[15px] font-medium text-white hover:bg-ink-2"
              >
                <BookUser className="size-4" aria-hidden="true" />
                Open record
              </Link>
              <MessageButton userId={focus.studentId} label={`Message ${firstNameOf(focus.studentName)}`} size="lg" />
              <Link to="/advisor?view=sessions" className="text-[15px] font-semibold text-burgundy hover:underline">
                All sessions
              </Link>
            </div>
          )}
        </section>
        {focus && (
          <NextUpCard
            appointment={focus}
            account={account}
            position={todays.indexOf(focus) + 1}
            total={todays.length}
          />
        )}
      </div>

      {focus && (
        <div className="mt-10">
          <PrepSheet
            appointment={focus}
            account={account}
            error={accountError}
            live={underWay}
            now={now}
            onStarted={started}
          />
        </div>
      )}

      <section aria-labelledby="today-activity" className="phone-card mt-8 p-5">
        <div className="mb-3.5 flex items-baseline justify-between gap-3">
          <h2 id="today-activity" className="eyebrow">Activity</h2>
          <Link to="/advisor?view=activity" className="text-[14px] font-semibold text-burgundy hover:underline">
            See all
          </Link>
        </div>
        {!logs && <p className="text-[13.5px] text-muted-ink">Loading activity…</p>}
        {logs && logs.length === 0 && <p className="text-[13.5px] text-muted-ink">No activity yet.</p>}
        {logs && logs.length > 0 && <ActivityList entries={logs.slice(0, 5)} now={new Date(now)} />}
      </section>

      <AlumniRadar alumniRadar={data.dashboard?.alumniRadar ?? []} />

      <WrapUpDialog
        key={wrapping?.id ?? "none"}
        open={Boolean(wrapping)}
        appointment={wrapping}
        nextUp={nextAfterWrap}
        now={now}
        onBack={() => setWrapping(null)}
        onFinished={finished}
      />

      <DemoGuide key="advisor-today" steps={todaySteps(firstNameOf(session.displayName), focus)} intro />
    </AppShell>
  );
}
