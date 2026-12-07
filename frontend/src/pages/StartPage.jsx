import { Navigate } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import { EntryPage } from "@/components/entry/EntryPage";

/**
 * The welcome, where a signed-out person lands: the signed-out page opened on
 * signing in (SCRUM-170). Someone already signed in is sent on to their side.
 */
export function StartPage() {
  const { session } = useAuth();
  if (session) return <Navigate to="/" replace />;
  return <EntryPage initial="signin" />;
}
