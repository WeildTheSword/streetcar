import { useState } from "react";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { advisorSections, advisorShellUser } from "@/components/advisor/advisorNav";
import { SubpageHero } from "@/components/advisor/SessionsView";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { LoadError, Panel, Pill } from "@/components/PagePanel";
import { useLoad } from "@/hooks/useLoad";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { fetchLogs } from "@/services/advisorService";

const SECTIONS = advisorSections("today");

const TYPES = [
  { value: "signup", label: "Sign-up", tone: "violet" },
  { value: "submission", label: "Submission", tone: "sky" },
  { value: "application", label: "Application", tone: "amber" },
  { value: "conversation", label: "Conversation", tone: "mint" },
  { value: "resume", label: "Resume", tone: "muted" },
  { value: "appointment", label: "Appointment", tone: "rose" },
];
const TYPE_BY_VALUE = Object.fromEntries(TYPES.map((type) => [type.value, type]));

/**
 * Activity entries, newest first: who, the kind, what happened, and when, both
 * relative and in full. Today shows the latest few; the Activity view all 50.
 */
export function ActivityList({ entries, now = new Date() }) {
  return (
    <ul className="flex flex-col divide-y divide-hairline" aria-label="Activity">
      {entries.map((entry, index) => {
        const kind = TYPE_BY_VALUE[entry.type] ?? { label: entry.type, tone: "muted" };
        return (
          <li key={`${entry.type}-${entry.at}-${index}`} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            <span className="size-9 shrink-0 overflow-hidden rounded-full bg-white">
              <PersonAvatar person={{ name: entry.actor, character: null }} size={36} />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-semibold text-ink">{entry.actor}</span>
                <Pill tone={kind.tone}>{kind.label}</Pill>
              </div>
              <p className="mt-0.5 text-[13px] text-ink-2">{entry.detail}</p>
            </div>
            <time
              dateTime={entry.at}
              title={formatDateTime(entry.at)}
              className="shrink-0 text-right text-[12px] leading-tight text-muted-ink tabular-nums"
            >
              <span className="block">{formatRelative(entry.at, now)}</span>
              <span className="block text-muted-ink-2">{formatDateTime(entry.at)}</span>
            </time>
          </li>
        );
      })}
    </ul>
  );
}

/** Today > Activity (/advisor?view=activity, frame 13): the last 50 events, filtered by kind with chips. */
export function AdvisorLogsPage() {
  const { session, logout } = useAuth();
  const { data: entries, error, reload } = useLoad(fetchLogs);
  const [type, setType] = useState("all");

  const shown = (entries ?? []).filter((entry) => type === "all" || entry.type === type);
  const chips = [{ value: "all", label: "All activity" }, ...TYPES];

  return (
    <AppShell sections={SECTIONS} user={advisorShellUser(session)} onSignOut={logout}>
      <SubpageHero title="Activity" line="THE LAST 50 THINGS THAT HAPPENED." active="activity" />

      <div role="group" aria-label="Show" className="mt-6 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[13.5px] text-muted-ink">Show</span>
        {chips.map((chip) => (
          <button
            key={chip.value}
            type="button"
            aria-pressed={type === chip.value}
            onClick={() => setType(chip.value)}
            className={cn(
              "h-9 rounded-full border bg-surface px-3.5 text-[14px] font-medium text-ink-2 transition-colors hover:text-ink",
              type === chip.value ? "border-2 border-ink text-ink" : "border-hairline",
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {error && <LoadError className="mt-5" message={error} onRetry={reload} />}
      {!entries && !error && <p className="mt-5 text-[13.5px] text-muted-ink">Loading activity…</p>}

      {entries && (
        <Panel
          className="mt-5 max-w-[900px]"
          title="Activity"
          meta={type === "all" ? `${entries.length} events` : `${shown.length} of ${entries.length} events`}
        >
          {shown.length === 0 ? (
            <p className="text-[13px] text-muted-ink">
              {entries.length === 0 ? "No activity yet." : "No activity of that kind."}
            </p>
          ) : (
            <ActivityList entries={shown} />
          )}
        </Panel>
      )}
    </AppShell>
  );
}
