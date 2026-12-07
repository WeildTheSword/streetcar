import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/useNow";
import { condenseSchedule, formatCountdown } from "@/lib/countdown";
import { cn } from "@/lib/utils";

/** How long until a session starts: "in 42 min", "Now" or "Done". */
function Countdown({ start, now, className }) {
  const label = formatCountdown(start, now);
  if (!label) return null;
  return (
    <span
      className={cn(
        "shrink-0 text-[11.5px] font-medium tnum",
        label === "Now" ? "text-mint" : "text-muted-ink",
        className,
      )}
    >
      {label}
    </span>
  );
}

function Initials({ children, small = false }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-[#d7d2c8] font-semibold text-[#3d3a35]",
        small ? "size-6 text-[9.5px]" : "size-7 text-[10px]",
      )}
    >
      {children}
    </span>
  );
}

/** Today's appointments, condensed: the next in full, a few more on one line each, the rest on the Appointments page. */
export function TodaySchedule({ schedule, nextStudentId }) {
  const now = new Date(useNow());
  const { next, rows, more } = condenseSchedule(schedule, nextStudentId, now);

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          Today&apos;s Schedule
        </h3>
        <div className="flex items-center gap-2">
          <Button asChild className="h-7 rounded-lg bg-ink text-[11.5px] hover:bg-ink-2">
            <Link to="/advisor/appointments">
              <Plus className="size-3.5" />
              New appointment
            </Link>
          </Button>
        </div>
      </div>

      {schedule.length === 0 && (
        <p className="mt-3.5 text-[13px] text-muted-ink">No appointments booked for today.</p>
      )}
      {schedule.length > 0 && !next && (
        <p className="mt-3.5 text-[13px] text-muted-ink">Today&apos;s appointments are all done.</p>
      )}

      {next && (
        <div className="mt-3.5">
          <div
            data-testid="schedule-next"
            className="rounded-[10px] border border-brass/45 bg-surface p-3.5"
          >
            <div className="flex items-start gap-2.5">
              <Initials>{next.a.initials}</Initials>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-[13px] font-semibold text-ink">{next.a.studentName}</div>
                <div className="text-[11px] text-muted-ink">
                  {next.a.major} · {next.a.year} · {next.a.gpa}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-0.5">
                <span className="text-[11.5px] text-muted-ink tnum">{next.a.time}</span>
                <Countdown start={next.start} now={now} className="text-ink" />
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] text-ink-2">
              <span className="size-1.5 rounded-full bg-brass" />
              Track: {next.a.track}
            </div>
            {next.a.tags?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {next.a.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-hairline/70 px-1.5 py-0.5 text-[10px] text-muted-ink"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {rows.length > 0 && (
            <ul className="mt-2 divide-y divide-hairline">
              {rows.map(({ a, start }) => (
                <li
                  key={a.id}
                  data-testid="schedule-row"
                  className="flex items-center gap-2.5 px-1 py-2"
                >
                  <Initials small>{a.initials}</Initials>
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">
                    {a.studentName}
                  </span>
                  <span className="shrink-0 text-[11.5px] text-muted-ink tnum">{a.time}</span>
                  <Countdown start={start} now={now} className="w-[84px] text-right" />
                </li>
              ))}
            </ul>
          )}

          {more > 0 && (
            <Link
              to="/advisor/appointments"
              className="mt-1.5 inline-block px-1 text-[12px] font-semibold text-ink hover:text-burgundy"
            >
              +{more} more
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
