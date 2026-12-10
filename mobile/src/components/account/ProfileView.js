import { useCallback } from "react";
import { View } from "react-native";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { Fact, SectionError, SectionLabel, SectionLoading } from "./AccountHeader";

export const ROLE_LABEL = { STUDENT: "Student", ADVISOR: "Advisor" };
export const SIGN_IN_LABEL = { password: "Email and password", google: "Google", apple: "Apple" };

/** "Investment Banker at Goldman Sachs", the role alone, or null when there is no goal. */
function goalLine(goal) {
  if (!goal?.targetRole) return null;
  return goal.targetCompany ? `${goal.targetRole} at ${goal.targetCompany}` : goal.targetRole;
}

/**
 * Profile (S55, A46): ABOUT YOU, what Streetcar has on file (GET /account):
 * name, email and role, and for a student their class year, their goal (GET
 * /me/goal) and how many profiles they have submitted; then how they signed in,
 * when the session knows. Read only: nothing edits these (Decision 2).
 */
export function ProfileView({ session }) {
  const student = session.role === "STUDENT";
  const load = useCallback(
    () => Promise.all([api.account(), student ? api.goal().catch(() => null) : null]).then(([account, goal]) => ({ account, goal })),
    [student],
  );
  const { data, error, reload } = useLoad(load);
  const method = SIGN_IN_LABEL[session.signInMethod];

  return (
    <View>
      <SectionLabel>ABOUT YOU</SectionLabel>
      {error && !data ? <SectionError onRetry={reload} /> : null}
      {!data && !error ? <SectionLoading>Loading your account.</SectionLoading> : null}
      {data ? (
        <View>
          <Fact label="Name" value={data.account.name ?? session.displayName} />
          <Fact label="Email" value={data.account.email} />
          <Fact label="Role" value={ROLE_LABEL[data.account.role] ?? ROLE_LABEL[session.role]} />
          {student ? (
            <>
              <Fact label="Class year" value={data.account.classYear ? String(data.account.classYear) : "Not set"} />
              <Fact label="Goal" value={goalLine(data.goal) ?? "No goal on file yet."} />
              <Fact label="Profiles submitted" value={String(data.account.submissionCount ?? 0)} />
            </>
          ) : null}
          {method ? <Fact label="Signed in with" value={method} /> : null}
        </View>
      ) : null}
    </View>
  );
}
