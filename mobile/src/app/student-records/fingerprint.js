import { Redirect } from "expo-router";

/* the old fingerprint page: the record is now Your record in the account sheet (SCRUM-254) */
export default function StudentFingerprint() {
  return <Redirect href="/account?view=record" />;
}
