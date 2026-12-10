import { ProfilesScreen } from "../../screens/ProfilesScreen";

/**
 * Academic profile (S57 to S59): the profiles list, its create and edit, as
 * it is, inside the sheet. New profile and Edit open `/profile/new` and
 * `/profile/<id>` over it. Delete stays the advisor's.
 */
export function AcademicView() {
  return <ProfilesScreen embedded />;
}
