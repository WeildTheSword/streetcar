import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

/** A heart that puts a course or section on the student's schedule, or takes it off: the phone's bordered square, red when on. */
export function HeartButton({ on, onClick, label }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-hairline-strong bg-surface text-muted-ink-2 transition-colors hover:bg-canvas"
    >
      <Heart className={cn("size-5", on && "fill-[#e5484d] text-[#e5484d]")} />
    </button>
  );
}
