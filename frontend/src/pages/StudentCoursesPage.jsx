import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileText } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { studentSections, studentShellUser } from "@/components/student/studentNav";
import { HeartButton } from "@/components/student/HeartButton";
import { RmpLine } from "@/components/student/RmpLine";
import { LoadError, PageHeading, Panel, Pill } from "@/components/PagePanel";
import { Input } from "@/components/ui/input";
import { useCompletedCourses } from "@/hooks/useCompletedCourses";
import { useLoad } from "@/hooks/useLoad";
import { useSchedule } from "@/hooks/useSchedule";
import { useStudentCounts } from "@/hooks/useStudentCounts";
import { formatDateTime } from "@/lib/format";
import { fetchCatalog, fetchCourses } from "@/services/courseService";
import { fetchSubmissions } from "@/services/submissionService";

const DEBOUNCE_MS = 300;
const LIMIT = 50;

// "CMPS 1500", "cmps-1500" and "CMPS1500" are the same course.
const normalize = (code) => (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** The most recent submission, by createdAt and then id. */
function latestOf(submissions) {
  return [...submissions].sort(
    (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0) || (b.id ?? 0) - (a.id ?? 0),
  )[0];
}

/** The course codes a submission lists as completed, trimmed and without blanks. */
const completedCodes = (submission) =>
  (submission?.completedCourses ?? "")
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean);

/** As the phone's Courses tab: the course table and the student's profiles, the latest of which says what they completed. */
const loadRecord = () =>
  Promise.all([fetchCourses(), fetchSubmissions()]).then(([courses, submissions]) => ({
    courses: courses ?? [],
    latest: latestOf(submissions ?? []),
  }));

const RECORD_HEADING = (
  <span className="inline-flex items-center gap-1.5">
    <FileText className="size-3.5 text-muted-ink" aria-hidden="true" />
    Your record
  </span>
);

/** "Your record", built the way the phone builds it: from the latest submitted profile. */
function RecordPanel({ record, error }) {
  if (!record) {
    return error ? (
      <Panel title={RECORD_HEADING}>
        <p className="text-[13px] text-muted-ink">Could not load your record. Reload the page to try again.</p>
      </Panel>
    ) : null;
  }
  const completed = completedCodes(record.latest);
  const catalogue = new Set(record.courses.map((course) => normalize(course.code)));
  const outside = completed.filter((code) => !catalogue.has(normalize(code)));
  return (
    <Panel title={RECORD_HEADING} meta={record.latest ? `${completed.length} completed` : undefined}>
      {!record.latest ? (
        <p className="text-[13px] text-muted-ink">
          No profile submitted yet.{" "}
          <Link to="/profiles" className="font-medium text-burgundy underline-offset-2 hover:underline">
            Submit one
          </Link>{" "}
          to mark the courses you have completed.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {formatDateTime(record.latest.createdAt) && (
            <p className="text-[12px] text-muted-ink">
              From your profile submitted {formatDateTime(record.latest.createdAt)}.
            </p>
          )}
          <div>
            <h3 className="text-[12.5px] font-medium text-ink-2">Not in the catalogue</h3>
            {outside.length === 0 ? (
              <p className="mt-1 text-[12.5px] text-muted-ink">Every completed course is in the catalogue.</p>
            ) : (
              <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Completed courses not in the catalogue">
                {outside.map((code) => (
                  <li key={code}>
                    <Pill>{code}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}

/** One section of a course: who teaches it, when and where, with a heart that puts it on the schedule. */
function SectionRow({ course, section, saved, onSave }) {
  const detail = [section.instructor, section.meeting, section.location].filter(Boolean).join(" · ");
  return (
    <li className="flex items-start gap-3 py-2 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 leading-tight">
        <div className="text-[13px] font-medium text-ink">Section {section.section}</div>
        {detail && <div className="mt-0.5 text-[12px] text-muted-ink">{detail}</div>}
        <RmpLine rating={section.rating} instructor={section.instructor} />
      </div>
      <HeartButton
        on={saved}
        onClick={onSave}
        label={`Save ${course.code} section ${section.section} to your schedule`}
      />
    </li>
  );
}

/** One catalogue course: its code, a Completed tag, title, credits, description and sections. */
function CourseItem({ course, completed, isSaved, toggle }) {
  return (
    <li data-testid="catalogue-course" className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-center gap-2">
        <span className="text-[12px] font-semibold tracking-wide text-burgundy tnum">{course.code}</span>
        {completed && <Pill tone="mint">Completed</Pill>}
      </div>
      <div className="mt-0.5 text-[14px] font-semibold text-ink">{course.title}</div>
      {(course.creditsText ?? course.credits) != null && (
        <div className="text-[12px] text-muted-ink-2">{course.creditsText ?? course.credits} credits</div>
      )}
      {course.description && <p className="mt-1 line-clamp-3 text-[12.5px] text-muted-ink">{course.description}</p>}
      {course.sections?.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-[10.5px] font-medium tracking-wide text-muted-ink-2 uppercase">Sections</div>
          <ul className="flex flex-col divide-y divide-hairline">
            {course.sections.map((section) => (
              <SectionRow
                key={section.crn ?? `${course.code}-${section.section}`}
                course={course}
                section={section}
                saved={isSaved(section.crn ?? course.code)}
                onSave={() =>
                  toggle({
                    code: course.code,
                    title: course.title,
                    credits: course.credits ?? null,
                    instructor: section.instructor ?? null,
                    meeting: section.meeting ?? null,
                    section: section.section,
                    crn: section.crn ?? null,
                    rating: section.rating ?? null,
                  })
                }
              />
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/** Courses: the Fall 2026 catalogue from GET /catalog, as the phone's Courses tab shows it. */
export function StudentCoursesPage() {
  const { session, logout, restartDemo } = useAuth();
  const { counts } = useStudentCounts();
  const { toggle, isSaved, error: saveError } = useSchedule();
  const { codes: audited } = useCompletedCourses();
  const { data: record, error: recordError } = useLoad(loadRecord);
  // Completed: from the degree audit, and from the latest submitted profile, as on the phone.
  const completed = new Set([...audited, ...completedCodes(record?.latest)].map(normalize));
  const isCompleted = (code) => completed.has(normalize(code));

  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ term: null, attempt: -1, courses: null, error: null });

  // The search waits for a pause in typing.
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let alive = true;
    fetchCatalog(term, LIMIT).then(
      (courses) => alive && setResult({ term, attempt, courses: courses ?? [], error: null }),
      (failure) => alive && setResult((previous) => ({ ...previous, term, attempt, error: failure.message })),
    );
    return () => {
      alive = false;
    };
  }, [term, attempt]);

  const settled = result.term === term && result.attempt === attempt;
  const courses = (result.courses ?? []).slice(0, LIMIT);
  const retry = () => setAttempt((n) => n + 1);

  return (
    <AppShell
      sections={studentSections("courses", counts)}
      user={studentShellUser(session)}
      onSignOut={logout}
      onRestart={restartDemo}
    >
      <PageHeading title="Course catalogue" lede="Fall 2026 · from tulanecourses.com" />
      {saveError && (
        <p role="alert" className="mt-3 text-[13px] text-rose">
          {saveError}
        </p>
      )}

      <div className="mt-6 grid grid-cols-[1fr_300px] items-start gap-6">
        <Panel
          title="Catalogue"
          meta={
            courses.length > 0
              ? `${courses.length} courses · ${courses.filter((course) => isCompleted(course.code)).length} completed`
              : undefined
          }
        >
          <Input
            type="search"
            aria-label="Search courses"
            placeholder="Search by code, title or topic"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") setTerm(query);
            }}
            className="mb-4 h-9 bg-white"
          />

          {settled && result.error ? (
            <LoadError message={result.error} onRetry={retry} />
          ) : !result.courses ? (
            <p className="text-[13.5px] text-muted-ink">Loading courses…</p>
          ) : courses.length === 0 ? (
            <p className="text-[13px] text-muted-ink">No courses match that search.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-hairline" aria-busy={!settled}>
              {courses.map((course) => (
                <CourseItem
                  key={course.code}
                  course={course}
                  completed={isCompleted(course.code)}
                  isSaved={isSaved}
                  toggle={toggle}
                />
              ))}
            </ul>
          )}
        </Panel>

        <RecordPanel record={record} error={recordError} />
      </div>
    </AppShell>
  );
}
