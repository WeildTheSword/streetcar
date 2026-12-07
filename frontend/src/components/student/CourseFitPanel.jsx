import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/student/Panel";

/** Next term's courses, ranked by fit to the student's target role. */
export function CourseFitPanel({ courses }) {
  return (
    <Panel
      data-tour="courses"
      title="Courses for Spring"
      sub="Ranked by fit to your target, not by what's popular."
      action={
        <Button asChild variant="outline" className="h-8 text-[13px]">
          <Link to="/student/courses">See all 8 →</Link>
        </Button>
      }
    >
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-hairline text-left">
            <th className="w-[110px] pb-2 eyebrow">
              Code
            </th>
            <th className="pb-2 eyebrow">
              Course
            </th>
            <th className="w-[150px] pb-2 eyebrow">
              Instructor
            </th>
            <th className="w-[90px] pb-2 text-right eyebrow">
              Fit
            </th>
          </tr>
        </thead>
        <tbody>
          {courses.map((course) => (
            <tr key={course.code} className="border-b border-hairline last:border-0">
              <td className="py-4 align-top text-[13px] font-semibold text-burgundy tnum">
                {course.code}
              </td>
              <td className="py-4 pr-6 align-top">
                <div className="text-[15px] font-semibold text-ink">{course.title}</div>
                <div className="mt-1 text-[13.5px] leading-relaxed text-muted-ink">
                  {course.why}
                </div>
              </td>
              <td className="py-4 align-top text-[13.5px] text-ink-2">
                {course.instructor}
                <div className="mt-0.5 text-[12px] text-muted-ink-2">
                  {course.meeting}
                  {course.credits ? ` · ${course.credits} credits` : ""}
                </div>
              </td>
              <td className="py-4 text-right align-top">
                <span className="text-[17px] font-bold text-ink tnum">
                  {course.fit}
                </span>
                <span className="ml-1 text-[12px] text-muted-ink-2">fit</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
