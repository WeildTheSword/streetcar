import { Redirect } from "expo-router";

/* Reports became the Students roster (A23), with Download CSV */
export default function AdvisorReports() {
  return <Redirect href="/advisor/students?tab=roster" />;
}
