import { Redirect } from "expo-router";

/* the schedule is My schedule on the Courses tab now (S32 to S36) */
export default function StudentSchedule() {
  return <Redirect href="/student/courses?tab=schedule" />;
}
