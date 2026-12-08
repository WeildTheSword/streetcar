import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Info } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { DemoGuide } from "@/components/DemoGuide";
import { CoursesHeader } from "@/components/courses/SemesterSelect";
import { RecommendedStrip } from "@/components/courses/RecommendedStrip";
import { studentSections, studentShellUser } from "@/components/student/studentNav";
import { HeartButton } from "@/components/student/HeartButton";
import { RmpLine } from "@/components/student/RmpLine";
import { LoadError, Pill } from "@/components/PagePanel";
import { Input } from "@/components/ui/input";
import { useCompletedCourses } from "@/hooks/useCompletedCourses";
import { useLoad } from "@/hooks/useLoad";
import { useSchedule } from "@/hooks/useSchedule";
import { useStudentCounts } from "@/hooks/useStudentCounts";
import {
  CURRENT_TERM,
  PLANNING_TERM,
  latestProfile,
  plannedEntries,
  profileCodes,
  resolveTerm,
  termsFor,
} from "@/lib/terms";
import { cn } from "@/lib/utils";
import { fetchStudent } from "@/services/api";
import { fetchCourses, fetchTermCatalog } from "@/services/courseService";
import { fetchSubmissions } from "@/services/submissionService";

const DEBOUNCE_MS = 300;
const LIMIT = 50;

// "CMPS 1500", "cmps-1500" and "CMPS1500" are the same course.
const normalize = (code) => (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** GET /courses (the graded MVP's course table, for the Core list chip) and the latest academic profile, whose completed courses are tagged. */
const loadTable = () =>
  Promise.all([fetchCourses(), fetchSubmissions()]).then(([courses, submissions]) => ({
    courses: courses ?? [],
    latest: latestProfile(submissions ?? []),
  }));

/**
 * The Core list: each GET /courses course the term's catalogue holds, looked
 * up by its own code (the catalogue runs to thousands of courses, so the first
 * page of a plain listing may hold none of them). A code's search also finds
 * longer codes such as its lab, so only the exact code is kept, and the search
 * box is matched on code or title as the server matches it. Each lookup falls
 * back to the current term as `fetchTermCatalog` does; `shown` says which term.
 */
async function fetchCoreCatalog(term, codes, search) {
  const found = await Promise.all(codes.map((code) => fetchTermCatalog(term, code, LIMIT)));
  const text = search.trim().toLowerCase();
  const matches = (course) =>
    !text || course.code.toLowerCase().includes(text) || (course.title ?? "").toLowerCase().includes(text);
  const courses = found
    .flatMap((each, i) => (each?.courses ?? []).filter((course) => normalize(course.code) === normalize(codes[i])))
    .filter(matches);
  return { courses, shown: found[0]?.shown ?? term };
}

/* Dawn's tour step 2 (frame 23), the one step this page shows: it sits second of the four, and its Next returns to My Path. */
const TOUR_STEP = {
  title: "Courses ranked by fit",
  target: "recommended",
  body: `Recommended for you: the ${PLANNING_TERM.name} courses that fit your target role, best fit first. Heart one to put it in your plan.`,
  href: "/student?tour=3",
};

/** One section of a course: who teaches it, when and where, and on a term still to take, a heart that puts it on the schedule. */
function SectionRow({ course, section, saved, onSave }) {
  const detail = [section.instructor, section.meeting, section.location].filter(Boolean).join(" · ");
  return (
    <li className="flex items-start gap-3 py-2 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 leading-tight">
        <div className="text-[13px] font-medium text-ink">Section {section.section}</div>
        {detail && <div className="mt-0.5 text-[12px] text-muted-ink">{detail}</div>}
        <RmpLine rating={section.rating} instructor={section.instructor} />
      </div>
      {onSave && (
        <HeartButton
          on={saved}
          onClick={onSave}
          label={`Save ${course.code} section ${section.section} to your schedule`}
        />
      )}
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
                onSave={
                  toggle &&
                  (() =>
                    toggle({
                      code: course.code,
                      title: course.title,
                      credits: course.credits ?? null,
                      instructor: section.instructor ?? null,
                      meeting: section.meeting ?? null,
                      section: section.section,
                      crn: section.crn ?? null,
                      rating: section.rating ?? null,
                    }))
                }
              />
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/** A list's state before its first load: which term, search, attempt and core codes the courses are for. */
const NOTHING_LOADED = { code: null, search: null, attempt: -1, key: null, courses: null, shown: null, error: null };

const CHIP = "h-9 rounded-full border px-3.5 text-[13px] font-medium transition-colors";

/**
 * Courses > Catalogue (frames 25, 27 and 28). `?term=` picks the term (the
 * current one by default). On the planning term the Recommended for you strip
 * leads and every section has a heart; the current term is being taken, so it
 * is browse only. Until Tulane publishes the planning term, its catalogue is
 * the current one, marked as such. `?tour=2` opens Dawn's tour at step 2.
 */
export function StudentCoursesPage() {
  const { session, logout } = useAuth();
  const { counts } = useStudentCounts();
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  /* Dawn's step 2, asked for once by the address, which then forgets it */
  const [touring] = useState(() => params.get("tour") === "2");
  const [home] = useState(location.pathname);
  const code = params.get("term") ?? (touring ? PLANNING_TERM.code : CURRENT_TERM.code);

  const { entries, toggle, isSaved, error: saveError } = useSchedule();
  const { courses: record, codes: audited } = useCompletedCourses();
  const { data: table, error: tableError, reload: reloadTable } = useLoad(loadTable);
  const { data: student, error: studentError } = useLoad(() => fetchStudent(session.profileId));
  const terms = termsFor(record);
  const term = resolveTerm(code, terms);
  const planning = term.kind === "planning";

  // Completed: from the degree audit, and from the latest submitted profile, as on the phone.
  const completed = new Set([...audited, ...profileCodes(table?.latest)].map(normalize));
  const isCompleted = (courseCode) => completed.has(normalize(courseCode));

  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [coreOnly, setCoreOnly] = useState(false);
  const [result, setResult] = useState(NOTHING_LOADED);
  const [coreResult, setCoreResult] = useState(NOTHING_LOADED);
  // The Core list's codes, one per course, as a key its lookups can depend on; null until GET /courses is in.
  const coreKey = table
    ? JSON.stringify([...new Map((table.courses ?? []).map((course) => [normalize(course.code), course.code])).values()])
    : null;

  // The address drops `?tour=` so a reload does not reopen Dawn, keeping the term she opened on.
  useEffect(() => {
    const now = new URLSearchParams(location.search);
    if (location.pathname !== home || !now.has("tour")) return;
    now.delete("tour");
    if (!now.has("term")) now.set("term", code);
    if (!now.has("tab")) now.set("tab", "catalogue");
    navigate({ pathname: location.pathname, search: `?${now.toString()}` }, { replace: true });
  }, [code, home, location.pathname, location.search, navigate]);

  // The search waits for a pause in typing.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let alive = true;
    fetchTermCatalog(resolveTerm(code, []), search, LIMIT).then(
      (found) =>
        alive && setResult({ code, search, attempt, courses: found?.courses ?? [], shown: found?.shown ?? null, error: null }),
      (failure) => alive && setResult((previous) => ({ ...previous, code, search, attempt, error: failure.message })),
    );
    return () => {
      alive = false;
    };
  }, [code, search, attempt]);

  // The Core list, looked up while its chip is on and GET /courses is in.
  useEffect(() => {
    if (!coreOnly || coreKey === null) return undefined;
    let alive = true;
    const key = coreKey;
    fetchCoreCatalog(resolveTerm(code, []), JSON.parse(key), search).then(
      (found) => alive && setCoreResult({ code, search, attempt, key, courses: found.courses, shown: found.shown, error: null }),
      (failure) =>
        alive && setCoreResult((previous) => ({ ...previous, code, search, attempt, key, error: failure.message })),
    );
    return () => {
      alive = false;
    };
  }, [coreOnly, coreKey, code, search, attempt]);

  const view = coreOnly ? coreResult : result;
  const settled =
    view.code === code && view.search === search && view.attempt === attempt && (!coreOnly || view.key === coreKey);
  const loadError = coreOnly && tableError ? tableError : settled ? view.error : null;
  const shown = view.code === code && view.shown ? view.shown : term;
  const fallback = shown.code !== term.code;
  const courses = coreOnly ? (coreResult.courses ?? []) : (result.courses ?? []).slice(0, LIMIT);
  const retry = () => (coreOnly && tableError ? reloadTable() : setAttempt((n) => n + 1));

  return (
    <AppShell sections={studentSections("courses", counts)} user={studentShellUser(session)} onSignOut={logout}>
      <CoursesHeader
        tab="catalogue"
        term={term}
        terms={terms}
        record={record}
        planned={plannedEntries(entries, record)}
      />
      {saveError && (
        <p role="alert" className="mt-3 text-[13px] text-rose">
          {saveError}
        </p>
      )}

      <section className="phone-card mt-8 p-5">
        {planning && (
          <RecommendedStrip
            term={term}
            courses={student?.courses ?? []}
            loading={!student && !studentError}
            isSaved={isSaved}
            onToggle={toggle}
          />
        )}

        <div className="flex items-center gap-2">
          <Input
            type="search"
            aria-label="Search courses"
            placeholder="Search by code, title or topic"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") setSearch(query);
            }}
            className="h-9 flex-1 bg-white"
          />
          <button
            type="button"
            aria-pressed={!coreOnly}
            onClick={() => setCoreOnly(false)}
            className={cn(CHIP, !coreOnly ? "border-ink text-ink" : "border-hairline-strong text-muted-ink")}
          >
            All
          </button>
          <button
            type="button"
            aria-pressed={coreOnly}
            onClick={() => setCoreOnly(true)}
            className={cn(CHIP, coreOnly ? "border-ink text-ink" : "border-hairline-strong text-muted-ink")}
          >
            Core list
          </button>
        </div>

        {term.kind === "now" && (
          <p
            data-testid="browse-note"
            className="mt-3 flex items-center gap-2 rounded-[10px] border border-sky/30 bg-sky/5 px-3.5 py-2.5 text-[13px] text-[#0c4a6e]"
          >
            <Info className="size-4 shrink-0" aria-hidden="true" />
            <span>
              {`${term.name} is under way, so this list is to browse. To plan with hearts, choose `}
              <Link
                to={`/student/courses?term=${PLANNING_TERM.code}&tab=catalogue`}
                className="font-semibold text-burgundy hover:underline"
              >
                {PLANNING_TERM.name}
              </Link>
              .
            </span>
          </p>
        )}
        {fallback && (
          <p className="mt-3 flex items-center gap-2 rounded-[10px] border border-amber/40 bg-amber/10 px-3.5 py-2.5 text-[13px] text-[#78350f]">
            <Info className="size-4 shrink-0" aria-hidden="true" />
            <span>{`${term.name} courses are not in yet. ${shown.name} is shown until they are.`}</span>
          </p>
        )}

        <div className="mt-4 mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="eyebrow">{`All ${shown.name} courses`}</h2>
          <span className="text-[12.5px] text-muted-ink">{`${shown.name} · from tulanecourses.com`}</span>
        </div>
        {courses.length > 0 && (
          <p className="-mt-2 mb-3 text-[12px] text-muted-ink-2">
            {`${courses.length} courses · ${courses.filter((course) => isCompleted(course.code)).length} completed`}
          </p>
        )}

        {loadError ? (
          <LoadError message={loadError} onRetry={retry} />
        ) : !view.courses ? (
          <p className="text-[13.5px] text-muted-ink">Loading courses…</p>
        ) : courses.length === 0 ? (
          <p className="text-[13px] text-muted-ink">
            {coreOnly ? "No core list courses match." : "No courses match that search."}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-hairline" aria-busy={!settled}>
            {courses.map((course) => (
              <CourseItem
                key={course.code}
                course={course}
                completed={isCompleted(course.code)}
                isSaved={isSaved}
                toggle={planning ? toggle : null}
              />
            ))}
          </ul>
        )}
      </section>

      {touring && <DemoGuide key="student-courses" steps={[TOUR_STEP]} first={2} total={4} name="hero" startAt={1} />}
    </AppShell>
  );
}
