import { Redirect } from "expo-router";

/* the old Alumni page: the Alumni Center is now the Alumni segment of Messages (SCRUM-265) */
export default function StudentAlumni() {
  return <Redirect href="/student/messages?filter=alumni" />;
}
