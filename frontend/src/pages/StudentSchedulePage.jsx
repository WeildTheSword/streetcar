import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Info } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { CoursesHeader } from "@/components/courses/SemesterSelect";
import { PastTermView } from "@/components/courses/PastTermView";
import { studentSections, studentShellUser } from "@/components/student/studentNav";
import { HeartButton } from "@/components/student/HeartButton";
import { RmpLine } from "@/components/student/RmpLine";
import { LoadError, Pill } from "@/components/PagePanel";
import { useCompletedCourses } from "@/hooks/useCompletedCourses";
import { useLoad } from "@/hooks/useLoad";
import { entryKey, useSchedule } from "@/hooks/useSchedule";
import { useStudentCounts } from "@/hooks/useStudentCounts";
import { DAY_NAMES, conflicts, formatTime, parseMeeting } from "@/lib/meeting";
import { creditsLabel } from "@/lib/pastCourses";
import {
  CURRENT_TERM,
  PLANNING_TERM,
  coursesIn,
  latestProfile,
  nowCourses,
  plannedEntries,
  resolveTerm,
  termsFor,
} from "@/lib/terms";
import { fetchTermCatalog } from "@/services/courseService";
import { fetchSubmissions } from "@/services/submissionService";

const DAYS = ["M", "T", "W", "R", "F"];

const courseCount = (n) => `${n} ${n === 1 ? "course" : "courses"}`;
const creditSum = (list) => list.reduce((sum, item) => sum + Number(item.credits || 0), 0);

/** The phone's card as a named region: its heading in small capitals, any count to the right. */
function Card({ id, title, meta, children }) {
  return (
    <section aria-labelledby={id} className="phone-card p-5">
      <div className="mb-3.5 flex items-baseline justify-between gap-3">
        <h2 id={id} className="eyebrow">
          {title}
        </h2>
        {meta && <span className="text-[12.5px] text-muted-ink-2">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

/** Monday to Friday, each day's courses in time order; a course whose meeting cannot be read is left off. */
function WeekView({ courses }) {
  const timed = courses
    .map((course, at) => ({ code: course.code, key: `${entryKey(course)}#${at}`, slot: parseMeeting(course.meeting) }))
    .filter((course) => course.slot);
  return (
    <div className="grid grid-cols-5 gap-3">
      {DAYS.map((day) => {
        const today = timed.filter((course) => course.slot.days.includes(day)).sort((a, b) => a.slot.start - b.slot.start);
        return (
          <section key={day} aria-label={DAY_NAMES[day]}>
            <h3 className="eyebrow mb-2">{DAY_NAMES[day]}</h3>
            {today.length === 0 ? (
              <p className="text-[13px] text-muted-ink-2">Free</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {today.map((course) => (
                  <li key={course.key} className="rounded-[10px] border border-hairline bg-canvas px-3 py-2 leading-tight">
                    <div className="text-[13.5px] font-semibold text-ink tnum">{course.code}</div>
                    <div className="mt-0.5 text-[12px] text-muted-ink tnum">
                      {formatTime(course.slot.start)} to {formatTime(course.slot.end)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** The catalogue sections of a course the student is taking but has not picked a section for. */
const SECTIONS_LIMIT = 10;

/**
 * For a saved course with no meeting and no section (one a transcript put on the schedule): when the
 * term's catalogue lists several sections, a button that opens them, and the one picked replaces the entry.
 */
function SectionPicker({ termCode, course, onChoose }) {
  const [sections, setSections] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => fetchTermCatalog(resolveTerm(termCode, []), course.code, SECTIONS_LIMIT))
      .then(
        (found) => {
          const match = (found?.courses ?? []).find((c) => c.code === course.code);
          if (alive) setSections(match?.sections ?? []);
        },
        () => {},
      );
    return () => {
      alive = false;
    };
  }, [termCode, course.code]);

  if (sections.length < 2) return null;
  return (
    <div className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((on) => !on)}
        className="text-[12.5px] font-medium text-burgundy underline"
      >
        Choose your section
      </button>
      {open && (
        <ul className="mt-1.5 flex flex-col gap-1">
          {sections.map((section) => (
            <li key={section.crn ?? section.section}>
              <button
                type="button"
                onClick={() =>
                  onChoose(course, {
                    code: course.code,
                    title: course.title,
                    credits: course.credits ?? null,
                    instructor: section.instructor ?? null,
                    meeting: section.meeting ?? null,
                    section: section.section ?? null,
                    crn: section.crn ?? null,
                    rating: section.rating ?? null,
                  })
                }
                className="w-full rounded-[10px] border border-hairline bg-canvas px-3 py-1.5 text-left text-[12.5px] text-ink"
              >
                {[section.meeting ?? "Time to be announced", section.instructor].filter(Boolean).join(" · ")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** How a schedule entry reads under its title: who teaches it and when. */
const entryLine = (course) =>
  [course.instructor, parseMeeting(course.meeting) ? course.meeting : "Time to be announced"].filter(Boolean).join(" · ");

/** The planning term (frame 29): the saved picks by day, any clash, and the Saved card with remove hearts. */
function PlanningView({ term, planned, toggle, replace }) {
  const clashes = conflicts(planned);
  if (planned.length === 0) {
    return (
      <Card id="saved-title" title="Saved">
        <p className="text-[13px] text-muted-ink">Heart a course to plan it.</p>
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      {clashes.length > 0 && (
        <div role="alert" className="rounded-[10px] border border-rose/40 bg-rose/5 px-4 py-3">
          <div className="text-[13px] font-semibold text-rose">Time conflict</div>
          {clashes.map(([a, b]) => (
            <div key={`${a}-${b}`} className="text-[12.5px] text-rose">
              {a} overlaps {b}
            </div>
          ))}
        </div>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_380px]">
        <Card
          id="week-title"
          title={`My schedule · ${term.name}`}
          meta={`${planned.length} saved, ${
            clashes.length === 0 ? "no clashes" : `${clashes.length} ${clashes.length === 1 ? "clash" : "clashes"}`
          }`}
        >
          <WeekView courses={planned} />
        </Card>
        <Card id="saved-title" title="Saved" meta={`${courseCount(planned.length)}, ${creditsLabel(creditSum(planned))}`}>
          <ul className="flex flex-col divide-y divide-hairline">
            {planned.map((course, at) => (
              <li
                key={`${entryKey(course)}#${at}`}
                data-testid="schedule-item"
                className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="text-[13.5px] font-semibold text-ink">
                    {course.code} · {course.title}
                  </div>
                  <div className="mt-0.5 text-[12px] text-muted-ink">{entryLine(course)}</div>
                  {"rating" in course && <RmpLine rating={course.rating} instructor={course.instructor} />}
                  {!course.meeting && !course.crn && <SectionPicker termCode={term.code} course={course} onChoose={replace} />}
                </div>
                <HeartButton on onClick={() => toggle(course)} label={`Remove ${course.code} from your schedule`} />
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-hairline pt-3 text-[12px] text-muted-ink">
            Heart a course in the catalogue to plan it here. Tap a filled heart to remove it.
          </p>
        </Card>
      </div>
    </div>
  );
}

/** The current term (frame 30): the courses in progress by day, and the Enrolled card, with no hearts. */
function NowView({ term, taking, entries, replace }) {
  const byCode = new Map(entries.map((entry) => [entry.code, entry]));
  const onWeek = taking.map((course) => byCode.get(course.code)).filter(Boolean);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_380px]">
      <Card id="week-title" title={`My schedule · ${term.name}`} meta={`${taking.length} in progress`}>
        <WeekView courses={onWeek} />
      </Card>
      <Card
        id="enrolled-title"
        title={`Enrolled · ${term.name}`}
        meta={`${courseCount(taking.length)}, ${creditsLabel(creditSum(taking))}`}
      >
        {taking.length === 0 ? (
          <p className="text-[13px] text-muted-ink">{`No courses in progress on file for ${term.name}.`}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-hairline">
            {taking.map((course, at) => {
              const entry = byCode.get(course.code);
              return (
                <li key={`${course.code}-${at}`} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="text-[13.5px] font-semibold text-ink">
                      {course.code} · {course.title}
                    </div>
                    {entry && <div className="mt-0.5 text-[12px] text-muted-ink">{entryLine(entry)}</div>}
                    {entry && !entry.meeting && !entry.crn && (
                      <SectionPicker termCode={term.code} course={entry} onChoose={replace} />
                    )}
                  </div>
                  <Pill tone="mint">In progress</Pill>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 border-t border-hairline pt-3 text-[12px] text-muted-ink">
          You are taking these now, so there are no hearts here. Grades arrive when the term ends.
        </p>
      </Card>
    </div>
  );
}

/**
 * Courses > My schedule (frames 29 to 32). `?term=` picks the term (the
 * current one by default): the planning term shows what is hearted for it,
 * the current term what is in progress, and a past term what the record says
 * was taken. Reached from Catalogue, a past term says so, with a way back.
 */
export function StudentSchedulePage() {
  const { session, logout } = useAuth();
  const { counts } = useStudentCounts();
  const location = useLocation();
  const code = new URLSearchParams(location.search).get("term") ?? CURRENT_TERM.code;
  const { entries, loaded, loadError, reload, toggle, replace, error: saveError } = useSchedule();
  const { courses: record, status: recordStatus } = useCompletedCourses();
  const { data: submissions, error: submissionsError } = useLoad(fetchSubmissions);
  const terms = termsFor(record);
  const term = resolveTerm(code, terms);
  const planned = plannedEntries(entries, record);
  const fromCatalogue = term.kind === "past" && location.state?.fromCatalogue;

  let body;
  if (term.kind === "past") {
    body =
      recordStatus === "loading" ? (
        <p className="text-[15px] text-muted-ink">Loading your record…</p>
      ) : (
        <PastTermView
          term={term}
          courses={coursesIn(record, term)}
          profile={latestProfile(submissions ?? [])}
          profileLoaded={submissions !== null || Boolean(submissionsError)}
        />
      );
  } else if (loadError && !loaded) {
    body = <LoadError message={loadError} onRetry={reload} />;
  } else if (!loaded || recordStatus === "loading") {
    body = <p className="text-[15px] text-muted-ink">Loading your schedule…</p>;
  } else if (term.kind === "now") {
    body = <NowView term={term} taking={nowCourses(record)} entries={entries} replace={replace} />;
  } else {
    body = <PlanningView term={term} planned={planned} toggle={toggle} replace={replace} />;
  }

  return (
    <AppShell sections={studentSections("courses", counts)} user={studentShellUser(session)} onSignOut={logout}>
      <CoursesHeader tab="schedule" term={term} terms={terms} record={record} planned={planned} />
      {saveError && (
        <p role="alert" className="mt-3 text-[13px] text-rose">
          {saveError}
        </p>
      )}
      <div className="mt-8 flex flex-col gap-5">
        {fromCatalogue && (
          <p
            data-testid="opened-note"
            className="flex items-center gap-2 rounded-[10px] border border-sky/30 bg-sky/5 px-3.5 py-2.5 text-[13px] text-[#0c4a6e]"
          >
            <Info className="size-4 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">{`${term.name} opened in My schedule.`}</strong>
              {" The catalogue lists terms you can still take. "}
              <Link
                to={`/student/courses?term=${PLANNING_TERM.code}&tab=catalogue`}
                className="font-semibold text-burgundy hover:underline"
              >
                {`Back to the ${PLANNING_TERM.name} catalogue`}
              </Link>
            </span>
          </p>
        )}
        {body}
      </div>
    </AppShell>
  );
}
