import { Link } from "react-router-dom";
import { Upload } from "lucide-react";
import { useAccountPanel } from "@/components/account/AccountPanelContext";
import { Pill } from "@/components/PagePanel";
import { formatDateTime } from "@/lib/format";
import { earnedCredits } from "@/lib/pastCourses";
import { termGpa } from "@/lib/termGroups";
import { profileCodes, updatePastCoursesHref } from "@/lib/terms";

// "CMPS 1500", "cmps-1500" and "CMPS1500" are the same course.
const normalize = (code) => (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Whether the profile lists every course taken this term (in progress is not taken yet). */
function profileCheck(term, courses, profile) {
  if (!profile) return "No academic profile submitted yet. Submit one to check this term against it.";
  const listed = new Set(profileCodes(profile).map(normalize));
  const missing = courses
    .filter((course) => course.status !== "IN_PROGRESS" && !listed.has(normalize(course.code)))
    .map((course) => course.code);
  const when = formatDateTime(profile.createdAt);
  const from = when ? `From your profile submitted ${when}.` : "From your latest profile.";
  return missing.length === 0 ? `${from} ${term.name} matches.` : `${from} Not on it yet: ${missing.join(", ")}.`;
}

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

/**
 * A past term on My schedule (frame 31): what the record says the student
 * took, with grades, credits and the term's GPA, read only. The record has no
 * meeting times, so there is no week grid. Update past courses goes back to
 * the transcript step; the second card checks the term against the latest
 * academic profile.
 */
export function PastTermView({ term, courses, profile, profileLoaded }) {
  const { open } = useAccountPanel();
  const gpa = termGpa(courses);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_380px]">
      <Card
        id="past-term-title"
        title={`Taken · ${term.name}`}
        meta={`${courses.length} ${courses.length === 1 ? "course" : "courses"}`}
      >
        <p className="mb-3 text-[12.5px] text-muted-ink">Class times are not on file for past terms.</p>
        {courses.length === 0 ? (
          <p className="text-[13px] text-muted-ink">{`No courses on file for ${term.name}.`}</p>
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-hairline">
              {courses.map((course, at) => (
                <li
                  key={`${course.code}-${at}`}
                  data-testid="past-course"
                  className="flex items-center gap-3 py-2.5 first:pt-0"
                >
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="text-[13.5px] font-semibold text-ink">{`${course.code} · ${course.title}`}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {course.status === "IN_PROGRESS" && <Pill tone="sky">In progress</Pill>}
                      {course.status === "TRANSFER" && <Pill tone="amber">Transfer</Pill>}
                      {course.inCatalogue === false && <Pill>Not in the catalogue</Pill>}
                    </div>
                  </div>
                  <span className="w-12 text-right text-[12.5px] text-muted-ink tnum">{`${course.credits} cr`}</span>
                  <span className="w-8 text-right text-[14px] font-semibold text-ink">{course.grade ?? ""}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-8">
              <div data-testid="term-credits">
                <div className="text-[30px] leading-none font-black tracking-[-0.03em] text-ink tnum">
                  {earnedCredits(courses)}
                </div>
                <div className="mt-1 text-[12px] text-muted-ink">credits</div>
              </div>
              {gpa !== null && (
                <div data-testid="term-gpa">
                  <div className="text-[30px] leading-none font-black tracking-[-0.03em] text-ink tnum">
                    {gpa.toFixed(2)}
                  </div>
                  <div className="mt-1 text-[12px] text-muted-ink">term GPA</div>
                </div>
              )}
            </div>
          </>
        )}
        <p className="mt-4 border-t border-hairline pt-3 text-[12.5px] text-muted-ink">
          From your transcript. Nothing to add or heart here: you have taken this term.
        </p>
        <Link
          to={updatePastCoursesHref(term.code)}
          className="mt-3 inline-flex items-center gap-2 rounded-[10px] border border-hairline-strong bg-surface px-3.5 py-2 text-[13.5px] font-medium text-ink hover:bg-canvas"
        >
          <Upload className="size-4" aria-hidden="true" />
          Update past courses
        </Link>
      </Card>

      <Card id="profile-check-title" title="Checked against your academic profile">
        {profileLoaded ? (
          <p className="text-[13px] text-muted-ink">{profileCheck(term, courses, profile)}</p>
        ) : (
          <p className="text-[13px] text-muted-ink">Loading your profile…</p>
        )}
        <button
          type="button"
          onClick={() => open("academic")}
          className="mt-2 text-[13.5px] font-semibold text-burgundy hover:underline"
        >
          Open academic profile
        </button>
      </Card>
    </div>
  );
}
