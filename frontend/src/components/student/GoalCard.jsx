import { useState } from "react";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { FirmLogo } from "@/components/FirmMark";
import { hasFirmLogo } from "@/lib/firmLogos";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/* The phone's goal card (mobile/src/components/GoalCard.js): the role and the
   company the student is aiming for, each a row with Change, which opens a
   list of the choices with a check on the current one. On the phone it is a
   sheet; here a dialog, so Escape and focus work as a browser expects. */

const ROW =
  "flex w-full items-center gap-1.5 py-2.5 text-left transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

function GoalRow({ label, value, logo, onOpen }) {
  return (
    <button type="button" aria-label={`${label}: ${value}. Change`} onClick={onOpen} className={ROW}>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] text-muted-ink">{label}</span>
        {logo ? <span className="mt-1 block">{logo}</span> : <span className="mt-0.5 block text-[17px] font-bold text-ink">{value}</span>}
      </span>
      <ChevronRight className="size-4 text-muted-ink-2" aria-hidden="true" />
    </button>
  );
}

/** A choice in the list: its name, or its logo when it has one, with its fit
 *  as a percent and a bar when it is known, checked when it is the current one. */
function Choice({ name, on, withLogo, fit, onChoose }) {
  const logo = withLogo && hasFirmLogo(name) ? <FirmLogo name={name} scale={1.4} /> : null;
  const known = Number.isFinite(fit);
  return (
    <button
      type="button"
      aria-label={known ? `${name}, ${fit}% fit` : name}
      aria-pressed={on}
      onClick={onChoose}
      className={cn(
        "flex min-h-[52px] w-full items-center gap-3 rounded-[14px] border-[1.2px] bg-surface px-3.5 py-2 text-left transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
        on ? "border-mint" : "border-[#e6e6ef]",
      )}
    >
      {logo ?? (
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold text-ink">{name}</span>
          {known && (
            <span className="mt-1.5 block h-1 w-full max-w-[260px] overflow-hidden rounded-full bg-[#eeede9]" aria-hidden="true">
              <span className={cn("block h-full rounded-full", on ? "bg-mint" : "bg-[#b9b4aa]")} style={{ width: `${fit}%` }} />
            </span>
          )}
        </span>
      )}
      {known && <span className="text-[15px] font-semibold text-ink tnum">{fit}%</span>}
      {on && <CheckCircle2 className={cn("size-5 text-mint", !known && "ml-auto")} aria-hidden="true" />}
    </button>
  );
}

/**
 * `goal` { role, company }; `roles` and `companies` the choices, by name;
 * `fits` each role's fit in percent, by name, where it is known;
 * `onChange({ role })` or `onChange({ company })` is called when one is chosen;
 * `error` says a change could not be saved. A page that opens the lists from
 * elsewhere (the hero's Change) passes `picking` ("role", "company" or null)
 * and `onPickingChange`; otherwise the card keeps that to itself.
 */
export function GoalCard({ goal, roles, companies, fits = {}, onChange, error, picking: given, onPickingChange, className, ...rest }) {
  /* which list is open: "role", "company" or null */
  const [own, setOwn] = useState(null);
  const picking = given !== undefined ? given : own;
  const setPicking = (next) => (onPickingChange ? onPickingChange(next) : setOwn(next));
  // A saved choice the lists no longer offer still shows as chosen.
  const withChoice = (list, value) => (value && !list.includes(value) ? [value, ...list] : list);
  const choices = picking === "role" ? withChoice(roles, goal.role) : withChoice(companies, goal.company);
  const current = picking === "role" ? goal.role : goal.company;
  const title = picking === "role" ? "Choose your target role" : "Choose your target company";

  return (
    <section {...rest} className={cn("phone-card px-5 py-3.5", className)}>
      <h2 className="eyebrow mb-1">Your goal</h2>
      <GoalRow label="Target role" value={goal.role} onOpen={() => setPicking("role")} />
      <div className="h-px bg-[#efeee9]" />
      <GoalRow label="Target company" value={goal.company} logo={hasFirmLogo(goal.company) ? <FirmLogo name={goal.company} scale={1.1} /> : null} onOpen={() => setPicking("company")} />
      {error && (
        <p role="alert" className="mt-1 mb-1 text-[13.5px] text-rose">
          {error}
        </p>
      )}

      <Dialog open={picking !== null} onOpenChange={(open) => !open && setPicking(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle className="text-[18px] font-extrabold text-ink">{title}</DialogTitle>
          <DialogDescription className="-mt-1 text-[13px] text-muted-ink">Pick one. Escape closes the list.</DialogDescription>
          <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
            {choices.map((name) => (
              <Choice
                key={name}
                name={name}
                on={name === current}
                withLogo={picking === "company"}
                fit={picking === "role" ? fits[name] : undefined}
                onChoose={() => {
                  onChange({ [picking]: name });
                  setPicking(null);
                }}
              />
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
