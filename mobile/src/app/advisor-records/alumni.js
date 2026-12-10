import { Redirect } from "expo-router";

/* the old Alumni Database: the Alumni Center is now the Alumni segment of Messages (SCRUM-265) */
export default function AdvisorAlumni() {
  return <Redirect href="/advisor/messages?filter=alumni" />;
}
