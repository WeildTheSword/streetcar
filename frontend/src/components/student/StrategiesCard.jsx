import { SectionCard } from "@/components/student/SectionCard";

/** The numbered strategies recommended for this student. */
export function StrategiesCard({ strategies }) {
  return (
    <SectionCard eyebrow="Strategies for me">
      <ul className="mt-2 flex flex-1 flex-col divide-y divide-hairline">
        {strategies.map((strategy) => (
          <li
            key={strategy.number}
            className="grid grid-cols-[26px_1fr] items-center gap-2.5 py-3"
          >
            <span className="text-[12px] font-medium text-muted-ink-2 tnum">
              {strategy.number}
            </span>
            <span className="text-[14px] font-medium text-ink">{strategy.text}</span>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
