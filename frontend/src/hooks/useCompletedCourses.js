import { useEffect, useState } from "react";
import { fetchCompletedCourses } from "@/services/studentService";

/**
 * The courses the student confirmed from their degree audit, from
 * GET /me/completed-courses, as the phone reads them. `status` is "loading",
 * then "ready", or "error" when they could not be fetched (the list is then
 * empty). `codes` holds every course code completed or transferred in, for
 * tagging the catalogue.
 */
export function useCompletedCourses() {
  const [state, setState] = useState({ courses: [], status: "loading" });

  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => fetchCompletedCourses())
      .then(
        (courses) => alive && setState({ courses: Array.isArray(courses) ? courses : [], status: "ready" }),
        () => alive && setState({ courses: [], status: "error" }),
      );
    return () => {
      alive = false;
    };
  }, []);

  const codes = new Set(state.courses.filter((c) => c.status !== "IN_PROGRESS").map((c) => c.code));
  return { courses: state.courses, status: state.status, codes };
}
