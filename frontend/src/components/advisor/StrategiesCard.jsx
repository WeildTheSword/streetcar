import { Sparkles } from "lucide-react";
import { SnapshotCard } from "@/components/advisor/SnapshotCard";

/** The suggested plays for the session. */
export function StrategiesCard({ firstName, strategies }) {
  return (
    <SnapshotCard
      title={`Strategies for ${firstName}`}
      icon={Sparkles}
      className="border-[#f3e7c4] bg-[#fdf8e8]"
    >
      <ul className="mt-3 flex flex-1 flex-col gap-2">
        {strategies.map((strategy) => (
          <li
            key={strategy.number}
            className="grid grid-cols-[26px_1fr] items-center gap-2.5 rounded-[10px] border border-[#f3e7c4] bg-white px-3 py-2.5"
          >
            <span className="text-[12px] font-medium text-muted-ink-2 tnum">
              {strategy.number}
            </span>
            <span className="text-[14px] font-medium text-ink">{strategy.text}</span>
          </li>
        ))}
      </ul>
    </SnapshotCard>
  );
}
