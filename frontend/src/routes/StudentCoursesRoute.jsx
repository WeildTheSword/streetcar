import { Navigate, useSearchParams } from "react-router-dom";
import { StudentCoursesPage } from "@/pages/StudentCoursesPage";
import { StudentSchedulePage } from "@/pages/StudentSchedulePage";
import { resolveTerm } from "@/lib/terms";

/**
 * /student/courses: `?tab=schedule` shows the schedule, and any other tab
 * (catalogue, or none) shows the course catalogue. The catalogue lists only
 * terms a student can still take, so a past `?term=` on it switches to My
 * schedule for that term (frame 32), telling the schedule it came from there.
 */
export function StudentCoursesRoute() {
  const [params] = useSearchParams();
  if (params.get("tab") === "schedule") return <StudentSchedulePage />;
  const term = params.get("term");
  if (term && resolveTerm(term, []).kind === "past") {
    return (
      <Navigate
        replace
        to={`/student/courses?term=${encodeURIComponent(term)}&tab=schedule`}
        state={{ fromCatalogue: true }}
      />
    );
  }
  return <StudentCoursesPage />;
}
