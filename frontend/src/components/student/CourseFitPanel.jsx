import { Link } from "react-router-dom";
import { FitMeter } from "@/components/student/FitMeter";
import { HeartButton } from "@/components/student/HeartButton";
import { RmpLine } from "@/components/student/RmpLine";

/** One recommended course, as the phone's row: what it is, how well it fits, why, and a heart for the schedule. */
function CourseRow({ course, saved, onToggle }) {
  return (
    <li className="py-4 first:pt-1 last:pb-0">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="text-[14.5px] font-semibold text-ink">
            {course.code} · {course.title}
          </div>
          <p className="mt-0.5 max-w-[640px] text-[13px] leading-snug text-muted-ink">{course.why}</p>
          <div className="mt-2 text-[11.5px] text-muted-ink-2">
            {course.instructor} · {course.meeting}
            {course.credits ? ` · ${course.credits} credits` : ""}
          </div>
          {"rating" in course && <RmpLine rating={course.rating} instructor={course.instructor} />}
        </div>
        <FitMeter fit={course.fit} />
        {onToggle && (
          <HeartButton
            on={saved}
            onClick={() => onToggle(course)}
            label={`Save ${course.code} to your schedule`}
          />
        )}
      </div>
    </li>
  );
}

/**
 * The recommended Fall 2026 courses, ranked by fit to the student's target
 * role, as the phone's portal lists them. With `isSaved` and `onToggle`, each
 * has a heart that puts it on the student's schedule.
 */
export function CourseFitPanel({ courses, isSaved, onToggle }) {
  return (
    <section data-tour="courses" className="phone-card p-5">
      <div className="mb-1.5 flex items-baseline justify-between gap-4">
        <h2 className="eyebrow">Recommended courses</h2>
        <Link to="/student/courses" className="text-[13px] font-semibold text-burgundy hover:underline">
          See all
        </Link>
      </div>
      <p className="mb-2 text-[13px] text-muted-ink">Bars show how well each fits your target role.</p>
      <ul className="flex flex-col divide-y divide-hairline">
        {courses.map((course) => (
          <CourseRow
            key={course.code}
            course={course}
            saved={isSaved?.(course.crn ?? course.code)}
            onToggle={onToggle}
          />
        ))}
      </ul>
    </section>
  );
}
