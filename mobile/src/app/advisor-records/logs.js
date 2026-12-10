import { Redirect } from "expo-router";

/** The old logs page: Activity is now a view of Today. */
export default function AdvisorLogs() {
  return <Redirect href="/advisor?view=activity" />;
}
