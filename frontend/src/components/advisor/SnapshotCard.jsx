import { cn } from "@/lib/utils";

/** A card that sums up part of the next student, as the phone's: an eyebrow over what it holds. */
export function SnapshotCard({ title, icon: Icon, className, children, ...rest }) {
  return (
    <div
      {...rest}
      className={cn(
        "phone-card flex flex-col p-5",
        className,
      )}
    >
      <div className="eyebrow flex items-center gap-1.5">
        {Icon && <Icon className="size-3.5 text-muted-ink-2" strokeWidth={2} />}
        {title}
      </div>
      {children}
    </div>
  );
}
