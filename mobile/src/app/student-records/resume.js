import { Redirect } from "expo-router";

/* the old resume page: Resume is a tab now */
export default function OldResume() {
  return <Redirect href="/student/resume" />;
}
