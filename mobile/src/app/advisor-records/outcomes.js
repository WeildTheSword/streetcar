import { Redirect } from "expo-router";

/** The old Outcomes page now lives under Students > Insights. */
export default function Outcomes() {
  return <Redirect href="/advisor/students?tab=insights" />;
}
