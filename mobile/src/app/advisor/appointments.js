import { Redirect } from "expo-router";

/** The old appointments page: Sessions is now a view of Today. */
export default function AdvisorAppointments() {
  return <Redirect href="/advisor?view=sessions" />;
}
