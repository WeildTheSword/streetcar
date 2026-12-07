import { EntryPage } from "@/components/entry/EntryPage";

/**
 * Making an account: the signed-out page opened on Get started (SCRUM-170).
 * The form is components/entry/CreateAccountForm.jsx.
 */
export function CreateAccountPage() {
  return <EntryPage initial="create" />;
}
