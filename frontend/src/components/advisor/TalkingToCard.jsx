import { Users } from "lucide-react";
import { SnapshotCard } from "@/components/advisor/SnapshotCard";
import { cn } from "@/lib/utils";

const STATUS_CHIP = {
  reply: "bg-mint/12 text-mint",
  sent: "bg-hairline text-muted-ink",
  draft: "bg-highlight text-brass",
  warm: "bg-rose/10 text-rose",
};

/** The alumni the student is in conversation with, and where each thread stands. */
export function TalkingToCard({ firstName, conversations }) {
  return (
    <SnapshotCard title={`${firstName} is talking to`} icon={Users}>
      <div className="mt-3 flex items-center gap-2">
        <span className="text-[14px] font-semibold text-ink">
          {conversations.length} alumni
        </span>
        <span className="rounded-md bg-hairline px-2 py-0.5 text-[11px] font-medium text-muted-ink">
          IB · Goldman
        </span>
      </div>
      <ul className="mt-3 flex flex-col gap-3">
        {conversations.map((convo) => (
          <li key={convo.name} className="flex items-center gap-3">
            <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-[#d7d2c8] text-[12px] font-bold text-[#3d3a35]">
              {convo.initials}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[14px] font-semibold text-ink">
                {convo.name}
              </span>
              <span className="block truncate text-[12.5px] text-muted-ink">
                {convo.role}
              </span>
            </span>
            <span
              className={cn(
                "shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium",
                STATUS_CHIP[convo.status] ?? "bg-hairline text-muted-ink",
              )}
            >
              {convo.statusLabel}
            </span>
          </li>
        ))}
      </ul>
    </SnapshotCard>
  );
}
