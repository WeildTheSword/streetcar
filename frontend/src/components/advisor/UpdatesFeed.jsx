import { CheckCircle2, CircleAlert, FileBarChart, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const FEED_ICON = {
  alert: { icon: CircleAlert, className: "text-rose" },
  check: { icon: CheckCircle2, className: "text-mint" },
  spark: { icon: Sparkles, className: "text-amber" },
  report: { icon: FileBarChart, className: "text-violet" },
};

/** Recent events across the advisor's students and alumni. */
export function UpdatesFeed({ updates }) {
  return (
    <section className="phone-card p-5">
      <h3 className="eyebrow">Updates</h3>
      <div className="mt-2 flex flex-col">
        {updates.map((item) => {
          const { icon: Icon, className } = FEED_ICON[item.kind] ?? FEED_ICON.report;
          return (
            <div
              key={item.title}
              className="flex gap-2.5 border-b border-hairline py-3 last:border-0"
            >
              <Icon className={cn("mt-0.5 size-4 shrink-0", className)} strokeWidth={2} />
              <div>
                <div className="text-[14.5px] font-semibold text-ink">{item.title}</div>
                <p className="mt-1 text-[13.5px] leading-snug text-muted-ink">
                  {item.detail}
                </p>
                <div className="mt-1 text-[12px] text-muted-ink-2">{item.time}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
