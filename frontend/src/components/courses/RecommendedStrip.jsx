import { FitMeter } from "@/components/student/FitMeter";
import { HeartButton } from "@/components/student/HeartButton";

/**
 * Recommended for you (frame 27, checklist rows 45 and 90): the courses the
 * student's record ranks by fit to their target role, best first, each with
 * its fit bars, why it is there, its meeting and a heart for the schedule.
 * Dawn's tour step 2 points at it.
 */
export function RecommendedStrip({ term, courses, isSaved, onToggle, loading = false }) {
  const title = `Recommended for you · ${term.name}`;
  const saved = courses.filter((course) => isSaved(course.crn ?? course.code)).length;
  return (
    <section
      aria-label={title}
      data-tour="recommended"
      className="mb-5 rounded-[12px] border border-amber/40 bg-[#fdf6e3] p-4"
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="eyebrow text-[#7a5b00]">{title}</h2>
        {saved > 0 && <span className="text-[12.5px] text-muted-ink">{`${saved} already saved`}</span>}
      </div>
      {loading ? (
        <p className="text-[13px] text-muted-ink">Loading recommendations…</p>
      ) : courses.length === 0 ? (
        <p className="text-[13px] text-muted-ink">No course recommendations yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <li key={course.crn ?? course.code} className="flex flex-col rounded-[10px] border border-hairline bg-surface p-3.5">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13.5px] font-semibold text-ink tnum">{course.code}</span>
                <FitMeter fit={course.fit} />
              </div>
              <div className="text-[14px] font-semibold leading-snug text-ink">{course.title}</div>
              {course.why && <p className="mt-1 line-clamp-3 text-[12.5px] leading-snug text-muted-ink">{course.why}</p>}
              <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                <span className="text-[12px] text-muted-ink-2">{course.meeting}</span>
                <HeartButton
                  on={isSaved(course.crn ?? course.code)}
                  onClick={() => onToggle(course)}
                  label={`Save ${course.code} to your schedule`}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
