import { Redirect } from "expo-router";

/* the old Appointments page: the sessions are now Advising sessions on My Path (S22) */
export default function StudentAppointments() {
  return <Redirect href="/student?section=sessions" />;
}
