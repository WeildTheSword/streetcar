import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/* The parts the sign-in card is made of, in the phone's style. */

/** The form as one white card, as on the phone. */
export function EntryCard({ children, ...rest }) {
  return (
    <div
      className="rounded-[24px] border-[1.2px] border-[#e6e6ef] bg-surface p-4 shadow-[0_10px_20px_rgba(0,0,0,0.08)] min-[576px]:rounded-[28px] min-[576px]:p-7"
      {...rest}
    >
      {children}
    </div>
  );
}

/** The rule between the ways in through another account and the email form. */
export function OrDivider() {
  return (
    <div aria-hidden className="my-3 flex items-center gap-2.5 min-[576px]:my-5">
      <span className="h-px flex-1 bg-[#ecebee]" />
      <span className="text-[12px] tracking-[1px] text-muted-ink-2">OR</span>
      <span className="h-px flex-1 bg-[#ecebee]" />
    </div>
  );
}

/** A labelled input in the phone's style. */
export function EntryField({ id, label, ...input }) {
  return (
    <div className="mb-3.5 flex flex-col gap-1.5 min-[576px]:mb-4">
      <Label htmlFor={id} className="text-[13px] font-semibold text-ink-2 min-[576px]:text-[14px]">
        {label}
      </Label>
      <Input
        id={id}
        className="h-11 rounded-xl border-[#e7e7e7] bg-surface px-3 text-[15px] text-ink placeholder:text-muted-ink-2 min-[576px]:h-12 md:text-[15px]"
        {...input}
      />
    </div>
  );
}

/** The one main action: black, larger than the rest. */
export function EntrySubmit({ children, waiting = false, ...rest }) {
  return (
    <button
      className={cn(
        "mt-0.5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[15.5px] font-semibold text-white transition-colors outline-none hover:bg-ink-2 focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed min-[576px]:h-[52px] min-[576px]:text-[16px]",
        /* still waiting on what it needs, as the phone dims it */
        waiting ? "opacity-35" : "disabled:opacity-70",
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/** What went wrong, in the phone's red. */
export function EntryError({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="mb-3 text-[14px] leading-5 text-[#b42318]">
      {children}
    </p>
  );
}
