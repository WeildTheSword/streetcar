import { Redirect } from "expo-router";

/* the old Profiles tab: the profiles are now Academic profile in the account sheet (SCRUM-254) */
export default function StudentProfiles() {
  return <Redirect href="/account?view=academic" />;
}
