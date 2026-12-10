import { Redirect } from "expo-router";

/** The old performance page: its numbers and weeks are in Today's Sessions view. */
export default function AdvisorPerformance() {
  return <Redirect href="/advisor?view=sessions" />;
}
