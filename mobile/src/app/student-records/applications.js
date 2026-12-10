import { Redirect } from "expo-router";

/* the old applications page: Applications is a tab now */
export default function OldApplications() {
  return <Redirect href="/student/applications" />;
}
