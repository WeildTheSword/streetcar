import { useEffect, useState } from "react";
import { ViewHeader } from "./AccountPanelContext";
import { useGoal } from "@/hooks/useGoal";
import { initialsOf } from "@/lib/format";
import { fetchAccount } from "@/services/advisorService";

const ROLE_LABEL = { STUDENT: "Student", ADVISOR: "Advisor", ALUMNI: "Alumni" };

function Fact({ label, value }) {
  return (
    <div className="grid grid-cols-[150px_1fr] items-baseline gap-3 border-b border-hairline py-2.5">
      <dt className="text-[10.5px] font-semibold tracking-[0.14em] text-muted-ink-2 uppercase">{label}</dt>
      <dd className="text-[14px] text-ink">{value}</dd>
    </div>
  );
}

// No fallback: a student with no goal yet reads "Not set".
const NO_GOAL = { role: "", company: "" };

/** The student's career goal, read only, from GET /me/goal as My Path reads it. */
function GoalFact() {
  const { goal } = useGoal(NO_GOAL);
  const shown = goal.role ? (goal.company ? `${goal.role} at ${goal.company}` : goal.role) : "Not set";
  return <Fact label="Goal" value={shown} />;
}

/** Profile (frames 45 and 27): what My Account showed about the signed-in user. */
export function ProfileView({ onBack }) {
  const [account, setAccount] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchAccount()
      .then((data) => !cancelled && setAccount(data))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <ViewHeader title="Profile." onBack={onBack} />
      <div className="px-6 py-6">
        <p className="eyebrow">About you</p>
        {error && <p role="alert" className="mt-4 text-[13.5px] text-rose">{error}</p>}
        {!account && !error && <p className="mt-4 text-[13.5px] text-muted-ink">Loading your account.</p>}
        {account && (
          <dl className="mt-3">
            <Fact label="Name" value={account.name} />
            <Fact label="Initials" value={initialsOf(account.name)} />
            <Fact label="Role" value={ROLE_LABEL[account.role] ?? account.role} />
            <Fact label="Email" value={account.email} />
            {account.role === "STUDENT" && (
              <>
                <Fact label="Class year" value={account.classYear ?? "Not set"} />
                <GoalFact />
                <Fact label="Profiles submitted" value={account.submissionCount} />
              </>
            )}
          </dl>
        )}
      </div>
    </>
  );
}
