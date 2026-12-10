import { Redirect } from "expo-router";

/* the old Account tab: the account is now the sheet the header character raises (SCRUM-254) */
export default function AdvisorAccount() {
  return <Redirect href="/account" />;
}
