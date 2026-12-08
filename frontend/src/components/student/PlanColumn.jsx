import { GoalCard } from "@/components/student/GoalCard";
import { WeekStack } from "@/components/student/WeekStack";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEK_MS = 7 * 86_400_000;

/**
 * When an expected graduation such as "May 2027" or "December 2026" (the
 * onboarding answer) falls: the middle of that month, about when Tulane
 * holds commencement. Null for anything else.
 */
function graduationDate(term) {
  const match = /^([A-Za-z]+)\s+(\d{4})$/.exec(String(term ?? "").trim());
  const month = match ? MONTHS.findIndex((name) => name.toLowerCase() === match[1].toLowerCase()) : -1;
  return month < 0 ? null : new Date(Number(match[2]), month, 15);
}

/** "December 7 · 23 weeks to graduation", or the date alone when graduation is unknown or past. */
function planMeta(now, graduation) {
  const today = now.toLocaleDateString("en-US", { month: "long", day: "numeric" });
  const at = graduationDate(graduation);
  if (!at || at <= now) return today;
  const weeks = Math.ceil((at - now) / WEEK_MS);
  return `${today} · ${weeks} ${weeks === 1 ? "week" : "weeks"} to graduation`;
}

/**
 * My Path's PLAN column (frames 17 and 19): the date and weeks to graduation
 * as its meta, Your goal, then This week. The goal props go to GoalCard (the
 * page holds which list is open, so the hero's Change opens the same one);
 * `actions` are this week's, `graduation` the expected graduation ("May 2027").
 */
export function PlanColumn({
  goal,
  roles,
  fits,
  companies,
  onGoalChange,
  goalError,
  picking,
  onPickingChange,
  actions = [],
  graduation,
  now = new Date(),
}) {
  return (
    <section aria-labelledby="plan-title" className="flex min-w-0 flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="plan-title" className="text-[30px] leading-none font-black tracking-[-0.04em] text-ink">
          PLAN
        </h2>
        <span data-testid="plan-meta" className="text-[13.5px] text-muted-ink">
          {planMeta(now, graduation)}
        </span>
      </div>
      <GoalCard
        goal={goal}
        roles={roles}
        fits={fits}
        companies={companies}
        onChange={onGoalChange}
        error={goalError}
        picking={picking}
        onPickingChange={onPickingChange}
      />
      {actions.length > 0 && <WeekStack actions={actions} />}
    </section>
  );
}
