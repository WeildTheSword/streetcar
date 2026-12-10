import { Redirect } from "expo-router";

/* the old Account tab: the account is now the sheet the header character raises (SCRUM-254) */
export default function StudentAccount() {
  return <Redirect href="/account" />;
}
