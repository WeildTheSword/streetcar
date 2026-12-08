import { useEffect, useState } from "react";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { studentSections, studentShellUser } from "@/components/student/studentNav";
import { HeartButton } from "@/components/student/HeartButton";
import { RmpLine } from "@/components/student/RmpLine";
import { LoadError, PageHeading, Panel } from "@/components/PagePanel";
import { useCompletedCourses } from "@/hooks/useCompletedCourses";
import { entryKey, useSchedule } from "@/hooks/useSchedule";
import { useStudentCounts } from "@/hooks/useStudentCounts";
import { DAY_NAMES, conflicts, formatTime, parseMeeting } from "@/lib/meeting";
import { creditsLabel, earnedCredits, groupByTerm, leaveOutCurrent } from "@/lib/pastCourses";
import { fetchCatalog } from "@/services/courseService";

const DAYS = ["M", "T", "W", "R", "F"];

/** Monday to Friday, each day's saved courses in time order; a course whose meeting cannot be read is left off. */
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
 * catalogue lists several sections, a button that opens them, and the one picked replaces the entry.
 */
function SectionPicker({ course, onChoose }) {
  const [sections, setSections] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => fetchCatalog(course.code, SECTIONS_LIMIT))
      .then(
        (found) => {
          const match = (found ?? []).find((c) => c.code === course.code);
          if (alive) setSections(match?.sections ?? []);
        },
        () => {},
      );
    return () => {
      alive = false;
    };
  }, [course.code]);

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

/** The courses read from the degree audit, newest term first, with credits per term and in all. */
function PastCoursesPanel({ courses }) {
  const total = earnedCredits(courses);
  return (
    <Panel title="Past courses" meta={total > 0 ? `${creditsLabel(total)} earned` : undefined}>
      <div className="flex flex-col gap-4">
        {groupByTerm(courses).map((group) => (
          <div key={group.term} data-testid="past-term">
            <h3 className="text-[12.5px] font-medium text-ink-2">
              {group.term}
              {group.credits > 0 ? ` · ${creditsLabel(group.credits)}` : ""}
            </h3>
            <ul className="mt-1 flex flex-col divide-y divide-hairline">
              {group.courses.map((course, index) => (
                <li key={`${course.code}-${index}`} className="py-2 leading-tight">
                  <div className="text-[13px] font-medium text-ink">
                    {course.code} · {course.title}
                  </div>
                  <div className="mt-0.5 text-[12px] text-muted-ink">
                    {[
                      course.grade,
                      creditsLabel(course.credits),
                      course.status === "IN_PROGRESS" ? "In progress" : null,
                      course.status === "TRANSFER" ? "Transfer" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** Schedule: the courses hearted in Courses or on My Path, laid out Monday to Friday, as the phone's Schedule tab. */
export function StudentSchedulePage() {
  const { session, logout } = useAuth();
  const { counts } = useStudentCounts();
  const { entries: saved, loaded, loadError, reload, toggle, replace, error: saveError } = useSchedule();
  const past = useCompletedCourses();
  const pastCourses = leaveOutCurrent(past.courses);

  const withCredits = saved.filter((course) => course.credits);
  const total = withCredits.reduce((sum, course) => sum + Number(course.credits), 0);
  const clashes = conflicts(saved);

  return (
    <AppShell
      sections={studentSections("schedule", counts)}
      user={studentShellUser(session)}
      onSignOut={logout}
    >
      <PageHeading
        title="Your schedule"
        lede={`Fall 2026${withCredits.length > 0 ? ` · ${total} credits` : ""}`}
      />
      {saveError && (
        <p role="alert" className="mt-3 text-[13px] text-rose">
          {saveError}
        </p>
      )}

      <div className="mt-6 flex max-w-[960px] flex-col gap-5">
        {loadError && !loaded ? (
          <LoadError message={loadError} onRetry={reload} />
        ) : !loaded ? (
          <p className="text-[15px] text-muted-ink">Loading your schedule…</p>
        ) : saved.length === 0 ? (
          <Panel>
            <p className="text-[13px] text-muted-ink">
              Nothing saved yet. Heart a course in Courses or on My Path to plan it here.
            </p>
          </Panel>
        ) : (
          <>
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
            <Panel title="Week">
              <WeekView courses={saved} />
            </Panel>
            <Panel title="Saved courses" meta={`${saved.length} saved`}>
              <ul className="flex flex-col divide-y divide-hairline">
                {saved.map((course, at) => (
                  <li key={`${entryKey(course)}#${at}`} data-testid="schedule-item" className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="text-[13.5px] font-semibold text-ink">
                        {course.code} · {course.title}
                      </div>
                      <div className="mt-0.5 text-[12px] text-muted-ink">
                        {[course.instructor, parseMeeting(course.meeting) ? course.meeting : "Time to be announced"]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                      {"rating" in course && <RmpLine rating={course.rating} instructor={course.instructor} />}
                      {!course.meeting && !course.crn && <SectionPicker course={course} onChoose={replace} />}
                    </div>
                    <HeartButton on onClick={() => toggle(course)} label={`Remove ${course.code} from your schedule`} />
                  </li>
                ))}
              </ul>
            </Panel>
          </>
        )}

        {past.status !== "loading" && pastCourses.length === 0 && (
          <Panel title="Past courses">
            <p className="text-[13px] text-muted-ink">
              No past courses on file. Add them from your degree audit on the Streetcar phone app, and they show up here
              and in the catalogue.
            </p>
          </Panel>
        )}
        {pastCourses.length > 0 && <PastCoursesPanel courses={pastCourses} />}
      </div>
    </AppShell>
  );
}
