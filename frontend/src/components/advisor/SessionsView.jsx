import { useState } from "react";
import { CalendarPlus, ChevronRight, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { BarRow, LoadError, Panel, Pill, StatTile } from "@/components/PagePanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clockTime, firstNameOf } from "@/lib/advisingMeeting";
import { isOver } from "@/lib/countdown";
import { localInputToIso, todayIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "today", label: "Today", to: "/advisor" },
  { key: "sessions", label: "Sessions", to: "/advisor?view=sessions" },
  { key: "activity", label: "Activity", to: "/advisor?view=activity" },
];

/** Today, Sessions and Activity: the three views of /advisor, the open one marked. */
export function TodayTabs({ active }) {
  return (
    <nav aria-label="Today views" className="inline-flex rounded-[12px] border border-hairline bg-surface p-1">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          to={tab.to}
          aria-current={tab.key === active ? "page" : undefined}
          className={cn(
            "rounded-[9px] px-4 py-1.5 text-[14px] font-medium text-ink-2 transition-colors hover:text-ink",
            tab.key === active && "bg-ink text-white hover:text-white",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

/** The head of a Today view (frames 11 and 13): Today > the view, its title, a line under it, the tabs. */
export function SubpageHero({ title, line, active, action }) {
  return (
    <div className="border-b border-ink pb-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[14px]">
        <Link to="/advisor" className="font-medium text-burgundy hover:underline">
          Today
        </Link>
        <ChevronRight className="size-3.5 text-muted-ink" aria-hidden="true" />
        <span className="text-muted-ink">{title}</span>
      </nav>
      <h1 className="mt-2 text-[56px] leading-[0.95] font-black tracking-[-0.045em] text-ink md:text-[72px]">
        {title.toUpperCase()}.
      </h1>
      <p className="mt-3 text-[22px] leading-tight font-black tracking-[-0.03em] text-ink md:text-[28px]">{line}</p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <TodayTabs active={active} />
        {action}
      </div>
    </div>
  );
}

const WORDS = ["NO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN"];
const countWord = (n) => WORDS[n] ?? String(n);

const dayKey = (iso) => todayIsoDate(new Date(iso));
const dayName = (iso) =>
  new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }).replace(",", "");

/** "Nov 30" for a "YYYY-MM-DD" week start, read as a calendar day. */
function weekLabel(weekStart) {
  const [y, m, d] = weekStart.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return todayIsoDate(new Date(y, m - 1, d + days));
}

/**
 * Today > Sessions (frames 11 and 12): the performance tiles, every booked
 * session grouped by day with its tags (finished and earlier ones marked Done,
 * with the advisor's notes), Cancel with Confirm cancel and Keep, the Book a
 * session form and the sessions by week. The page loads the data and books and
 * cancels through `onBook` and `onCancel`; `now` is in ms.
 */
export function SessionsView({
  appointments,
  students,
  performance,
  performanceError,
  now,
  justBookedId,
  onBook,
  onCancel,
  error,
}) {
  const [studentId, setStudentId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [tags, setTags] = useState("");
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);

  const today = todayIsoDate(new Date(now));
  const sorted = [...appointments].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  const done = (a) => Boolean(a.endedAt) || isOver(new Date(a.startsAt), now);
  const todays = sorted.filter((a) => dayKey(a.startsAt) === today);
  const next = todays.find((a) => !done(a));
  const line =
    todays.length === 0
      ? "NOTHING BOOKED TODAY."
      : `${countWord(todays.length)} TODAY. ${next ? `${firstNameOf(next.studentName).toUpperCase()} IS NEXT.` : "ALL DONE."}`;

  const groups = [];
  for (const appointment of sorted) {
    const key = dayKey(appointment.startsAt);
    if (key < today) continue;
    const label = key === today ? `Today, ${dayName(appointment.startsAt)}` : dayName(appointment.startsAt);
    const group = groups.find((g) => g.key === key);
    if (group) group.items.push(appointment);
    else groups.push({ key, label, items: [appointment] });
  }
  const past = sorted.filter((a) => dayKey(a.startsAt) < today).reverse();
  if (past.length > 0) groups.push({ key: "past", label: "Past sessions", items: past });

  const weeks = performance?.weeks ?? [];
  const max = weeks.reduce((most, week) => Math.max(most, week.appointments), 0);
  const isCurrent = (week) => week.weekStart <= today && today <= addDays(week.weekStart, 6);

  async function book(event) {
    event.preventDefault();
    setFormError(null);
    const iso = startsAt ? localInputToIso(startsAt) : null;
    if (!studentId || !iso) {
      setFormError("Choose a student and a date and time.");
      return;
    }
    setSaving(true);
    try {
      await onBook({ studentId: Number(studentId), startsAt: iso, tags });
      setStudentId("");
      setStartsAt("");
      setTags("");
    } catch (failure) {
      setFormError(failure?.message || "Unable to book that session. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <SubpageHero
        title="Sessions"
        line={line}
        active="sessions"
        action={
          <Button type="button" onClick={() => document.getElementById("appointment-student")?.focus()} className="hover:bg-ink-2">
            <Plus className="size-4" aria-hidden="true" />
            Book a session
          </Button>
        }
      />

      {performanceError && <LoadError className="mt-6" message={performanceError} />}
      {performance && (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatTile label="Sessions this term" value={performance.appointmentsTotal} hint={`${performance.completed} completed`} />
          <StatTile label="Upcoming" value={performance.upcoming} />
          <StatTile label="This week" value={performance.thisWeek} />
          <StatTile
            label="Coverage"
            value={`${performance.coveragePercent}%`}
            hint={`${performance.studentsSeen} of ${performance.students} students seen`}
          />
        </div>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section aria-labelledby="sessions-booked" className="phone-card p-5">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="sessions-booked" className="eyebrow">Booked</h2>
            <span className="text-[12.5px] text-muted-ink-2">Soonest first</span>
          </div>
          {error && <p role="alert" className="mb-3 text-[13px] text-rose">{error}</p>}
          {groups.length === 0 && <p className="text-[13.5px] text-muted-ink">No sessions booked.</p>}
          {groups.map((group) => (
            <div key={group.key} role="group" aria-label={group.label} className="mt-3 first:mt-0">
              <div className="eyebrow">{group.label}</div>
              <ul className="mt-1 flex flex-col divide-y divide-hairline">
                {group.items.map((appointment) => {
                  const finished = done(appointment);
                  return (
                    <li key={appointment.id} className="flex items-start gap-3 py-3">
                      <span className="size-9 shrink-0 overflow-hidden rounded-full bg-white">
                        <PersonAvatar person={{ name: appointment.studentName, character: appointment.character ?? null }} size={36} />
                      </span>
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="text-[14.5px] font-semibold text-ink">{appointment.studentName}</div>
                        <div className="text-[13px] text-muted-ink tabular-nums">
                          {group.key === "past" ? `${dayName(appointment.startsAt)}, ` : ""}
                          {clockTime(new Date(appointment.startsAt))}
                        </div>
                        {appointment.tags?.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {appointment.tags.map((tag) => (
                              <Pill key={tag}>{tag}</Pill>
                            ))}
                          </div>
                        )}
                        {finished && appointment.notes && (
                          <p className="mt-1.5 text-[13px] text-ink-2">{appointment.notes}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {appointment.id === justBookedId && <Pill tone="mint">Just booked</Pill>}
                        {finished ? (
                          <Pill tone="mint">Done</Pill>
                        ) : confirmingId === appointment.id ? (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => {
                                setConfirmingId(null);
                                onCancel(appointment.id);
                              }}
                              className="h-8 border-rose/40 text-[13px] text-rose"
                            >
                              Confirm cancel
                            </Button>
                            <Button type="button" variant="ghost" onClick={() => setConfirmingId(null)} className="h-8 text-[13px]">
                              Keep
                            </Button>
                          </>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmingId(appointment.id)}
                            className="h-8 text-[13px]"
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        <div className="flex flex-col gap-5">
          <Panel title="Book a session">
            <form onSubmit={book} className="flex flex-col gap-3.5" noValidate>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="appointment-student" className="text-[13px] font-semibold text-ink">
                  Student
                </Label>
                <select
                  id="appointment-student"
                  value={studentId}
                  onChange={(event) => setStudentId(event.target.value)}
                  className="h-10 rounded-lg border border-hairline-strong bg-white px-2.5 text-[14px] text-ink"
                >
                  <option value="">Choose a student</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="appointment-time" className="text-[13px] font-semibold text-ink">
                  Date and time
                </Label>
                <Input
                  id="appointment-time"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(event) => setStartsAt(event.target.value)}
                  className="h-10 rounded-lg border-hairline-strong bg-white text-[14px]"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="appointment-tags" className="text-[13px] font-semibold text-ink">
                  Tags
                </Label>
                <Input
                  id="appointment-tags"
                  placeholder="First session, Resume review"
                  value={tags}
                  onChange={(event) => setTags(event.target.value)}
                  className="h-10 rounded-lg border-hairline-strong bg-white text-[14px]"
                />
              </div>
              {formError && <p role="alert" className="text-[13px] text-rose">{formError}</p>}
              <Button type="submit" disabled={saving} className="h-10 bg-ink text-[14px] hover:bg-ink-2">
                <CalendarPlus className="size-4" aria-hidden="true" />
                {saving ? "Booking…" : "Book session"}
              </Button>
            </form>
          </Panel>

          <section aria-labelledby="sessions-weeks" className="phone-card p-5">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 id="sessions-weeks" className="eyebrow">Sessions by week</h2>
              <span className="text-[12.5px] text-muted-ink-2">Five back, this week, two ahead</span>
            </div>
            {weeks.length === 0 || max === 0 ? (
              <p className="text-[13px] text-muted-ink">No sessions in this window yet.</p>
            ) : (
              <ul className="flex flex-col">
                {weeks.map((week) => (
                  <BarRow
                    key={week.weekStart}
                    label={isCurrent(week) ? `This week · ${weekLabel(week.weekStart)}` : `Week of ${weekLabel(week.weekStart)}`}
                    value={week.appointments}
                    max={max}
                    highlight={isCurrent(week)}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
