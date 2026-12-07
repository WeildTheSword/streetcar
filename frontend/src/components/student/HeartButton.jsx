import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

/** A heart that puts a course or section on the student's schedule, or takes it off. */
export function HeartButton({ on, onClick, label }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className="flex size-8 shrink-0 items-center justify-center rounded-[10px] text-muted-ink-2 transition-colors hover:bg-hairline/60 hover:text-burgundy"
    >
      <Heart className={cn("size-4", on && "fill-burgundy text-burgundy")} />
    </button>
  );
}
