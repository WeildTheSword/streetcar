import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import { EntryPage } from "@/components/entry/EntryPage";

/**
 * The welcome, where a signed-out person lands: the signed-out page opened on
 * signing in (SCRUM-170). Someone already signed in when it opens is sent on
 * to their side; someone who signs in here stays while the page turns (SCRUM-172),
 * and the form moves them on.
 */
export function StartPage() {
  const { session } = useAuth();
  const [signedInAlready] = useState(() => Boolean(session));
  if (signedInAlready) return <Navigate to="/" replace />;
  return <EntryPage initial="signin" />;
}
