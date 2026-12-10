import { termGpa } from "../components/audit/termGroups";
import { creditsLabel, earnedCredits } from "./pastCourses";

/**
 * The ticket's Transcript line, as the web's RecordView transcriptLine: the earned credits of
 * `courses`, then `GPA x.xx` (the GPA over those courses, else `student.gpa`), joined by ` · `.
 * A part that is missing is left out, so no courses and no GPA give "".
 */
export function transcriptLine(courses, student) {
  const list = courses ?? [];
  const credits = earnedCredits(list);
  const gpa = termGpa(list) ?? (typeof student?.gpa === "number" ? student.gpa : null);
  return [credits > 0 ? creditsLabel(credits) : null, gpa != null ? `GPA ${gpa.toFixed(2)}` : null]
    .filter(Boolean)
    .join(" · ");
}
