import { Redirect } from "expo-router";

/** The old Hiring Trends page now lives under Students > Insights. */
export default function Trends() {
  return <Redirect href="/advisor/students?tab=insights" />;
}
