import { creditsLabel } from "@/lib/pastCourses";
import { gpaLabel } from "@/lib/termGroups";

const totals = (row) =>
  [creditsLabel(row.hours), row.gpa != null ? gpaLabel(row.gpa) : null].filter(Boolean).join(" · ");

/**
 * One transcript term (a group from termGroups), as the phone's TermSection: its name under a
 * bold rule with a Dean's List badge when it has one, its notes, its courses (`children`), then a
 * small footer with This term and Cumulative. `complete` false hides the footer while the term's
 * rows are still coming in.
 */
export function TermSection({ group, complete = true, children }) {
  const notes = [
    group.program,
    ...group.transferCredits.map((t) => `Transfer credit: ${creditsLabel(t.hours)} from ${t.institution}`),
    group.withdrawnOn ? `Withdrawn ${group.withdrawnOn}` : null,
  ].filter(Boolean);

  return (
    <section data-testid="term-section" className="mt-3 first:mt-0">
      <div className="flex items-center gap-2 border-t-2 border-ink pt-2 pb-1">
        <h3 className="text-[14px] font-bold tracking-[-0.01em] text-ink">{group.term}</h3>
        {group.deansList && (
          <span className="rounded-full bg-brass px-2 py-0.5 text-[11px] font-semibold text-white">
            Dean&apos;s List
          </span>
        )}
      </div>
      {notes.map((note) => (
        <p key={note} className="mb-0.5 text-[12px] text-muted-ink">
          {note}
        </p>
      ))}
      {children}
      {complete && (group.thisTerm || group.cumulative) && (
        <div className="mt-1.5 flex flex-col gap-0.5 border-t border-hairline pt-1.5 text-[11.5px] font-semibold text-muted-ink">
          {group.thisTerm && <p>This term: {totals(group.thisTerm)}</p>}
          {group.cumulative && <p>Cumulative: {totals(group.cumulative)}</p>}
        </div>
      )}
    </section>
  );
}
