import { Redirect } from "expo-router";
import { useSession } from "../lib/session";
import { AccountScreen } from "../screens/AccountScreen";

/** The account, raised over the tabs by the header character (S53, A01).
 *  Today's account screen until the account sheet replaces it. An alum's
 *  account is their Me tab (Decision 5). */
export default function AccountRoute() {
  const { session, restoring } = useSession();
  if (restoring) return null;
  if (!session) return <Redirect href="/start" />;
  if (session.role === "ALUMNI") return <Redirect href="/alumni/me" />;
  return <AccountScreen />;
}
