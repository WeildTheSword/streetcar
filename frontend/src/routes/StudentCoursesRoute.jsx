import { useSearchParams } from "react-router-dom";
import { StudentCoursesPage } from "@/pages/StudentCoursesPage";
import { StudentSchedulePage } from "@/pages/StudentSchedulePage";

/**
 * /student/courses: `?tab=schedule` shows the schedule, and any other tab
 * (catalogue, or none) shows the course catalogue. `?term=` is left for the
 * page to read.
 */
export function StudentCoursesRoute() {
  const [params] = useSearchParams();
  return params.get("tab") === "schedule" ? <StudentSchedulePage /> : <StudentCoursesPage />;
}
