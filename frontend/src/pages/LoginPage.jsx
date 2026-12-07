import { EntryPage } from "@/components/entry/EntryPage";

/**
 * Log in, for someone who already has an account, and where signing out
 * lands: the signed-out page opened on signing in (SCRUM-170). The form is
 * components/entry/SignInForm.jsx.
 */
export function LoginPage() {
  return <EntryPage initial="signin" />;
}
