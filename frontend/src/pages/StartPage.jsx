import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import { EntryPage } from "@/components/entry/EntryPage";
import { PhoneOpening } from "@/components/entry/PhoneOpening";
import { usePhoneWidth } from "@/components/entry/usePhoneWidth";

/**
 * The welcome, where a signed-out person lands: the signed-out page opened on
 * signing in (SCRUM-170). Someone already signed in when it opens is sent on
 * to their side; someone who signs in here stays while the page turns (SCRUM-172),
 * and the form moves them on. On a phone-width screen it opens as the phone
 * app does instead (SCRUM-234): its Streetcar logo animation, then Get started
 * and I already have an account, which lead to the forms.
 */
export function StartPage() {
  const { session } = useAuth();
  const [signedInAlready] = useState(() => Boolean(session));
  const phone = usePhoneWidth();
  if (signedInAlready) return <Navigate to="/" replace />;
  return phone ? <PhoneOpening /> : <EntryPage initial="signin" />;
}
