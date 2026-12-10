import { Redirect } from "expo-router";

/* the profiles now live under Students (A30) */
export default function AdvisorProfiles() {
  return <Redirect href="/advisor/students?tab=profiles" />;
}
