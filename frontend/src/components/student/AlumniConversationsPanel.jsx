import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const CONVO_CHIP = {
  reply: "text-[#047857]",
  draft: "text-[#6d28d9]",
  warm: "text-[#be123c]",
  sent: "text-muted-ink",
};

/** The student's open alumni threads, most recent first, as the phone's card lists them. */
export function AlumniConversationsPanel({ conversations }) {
  return (
    <section className="phone-card p-5">
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 className="eyebrow">Alumni conversations</h2>
        <Link to="/student/alumni" className="text-[13px] font-semibold text-burgundy hover:underline">
          Inbox
        </Link>
      </div>
      <ul className="flex flex-col divide-y divide-hairline">
        {conversations.map((convo) => (
          <li key={convo.name} className="py-3 first:pt-1 last:pb-0">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#d7d2c8] text-[12px] font-semibold text-[#3d3a35]">
                {convo.initials}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-ink">{convo.name}</div>
                <div className="truncate text-[11.5px] text-muted-ink-2">{convo.role}</div>
              </div>
              <span className="text-[11.5px] whitespace-nowrap text-muted-ink-2">{convo.time}</span>
              {convo.unread && <span role="img" aria-label="Unread" className="size-[7px] rounded-full bg-burgundy" />}
            </div>
            <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted-ink">
              {convo.prefix ? `${convo.prefix} ` : ""}
              {convo.snippet}
            </p>
            <div className="mt-1 text-[11.5px] text-muted-ink-2">
              <span className={cn("font-semibold", CONVO_CHIP[convo.status] ?? "text-muted-ink")}>{convo.statusLabel}</span>
              {convo.meta ? ` · ${convo.meta}` : ""}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
