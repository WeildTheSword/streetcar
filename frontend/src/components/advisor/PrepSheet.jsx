import { BookUser, Briefcase, CalendarDays, Check, Clock, FileText, MessageSquare, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { AlumniIcon } from "@/components/character/AlumniIcon";
import { Pill } from "@/components/PagePanel";
import { StartHuddleButton } from "@/components/advisor/StartHuddleButton";
import { ADVISING_ROOM, clockTime, firstNameOf } from "@/lib/advisingMeeting";
import { applicationStatus } from "@/lib/applicationStatus";
import { todayIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── reading the student's records ─────────────────────────── */

/** "Nov 4" */
const shortDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "11:30" without the AM or PM, as the lede says it. */
const bareTime = (date) => clockTime(date).replace(/\s*[AP]M$/i, "");

/** The newest profile the student submitted, or null. */
const latestSubmission = (account) =>
  [...(account?.submissions ?? [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] ?? null;

/** The student's session before this one, or null when this is the first. */
function lastSessionBefore(account, appointment) {
  const start = new Date(appointment.startsAt);
  return (
    (account?.appointments ?? [])
      .filter((a) => a.id !== appointment.id && new Date(a.startsAt) < start)
      .sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt))[0] ?? null
  );
}

/** "Last session Nov 4: Resume review", or without the colon when it had no tags. */
const lastSessionLine = (last) =>
  `Last session ${shortDate(last.startsAt)}${last.tags?.length ? `: ${last.tags.join(", ")}` : ""}`;

const STATUS_MOVE = {
  offer: (app) => `${app.company} made an offer`,
  interview: (app) => `${app.company} moved to Interview`,
  rejected: (app) => `${app.company} turned it down`,
};

/**
 * What changed since `since` (an ISO instant, or null for everything), from
 * the student's own records: applications made, applications that moved,
 * alumni who replied and a resume read again. Courses saved for next term are
 * not here: no record an advisor can read holds them.
 */
function changesSince(account, since) {
  const after = (iso) => Boolean(iso) && (!since || new Date(iso) > new Date(since));
  const sinceDay = since ? todayIsoDate(new Date(since)) : null;
  const items = [];
  const apps = account?.applications ?? [];
  const fresh = apps.filter((app) => !sinceDay || (app.appliedOn ?? "") >= sinceDay);
  if (fresh.length > 0) {
    items.push({
      key: "applications",
      icon: Briefcase,
      title: `${fresh.length} new application${fresh.length === 1 ? "" : "s"}`,
      detail: `${fresh.map((app) => app.company).join(", ")}.`,
    });
  }
  for (const app of apps) {
    if (fresh.includes(app) || !STATUS_MOVE[app.status] || !after(app.updatedAt)) continue;
    items.push({ key: `app-${app.id}`, icon: Check, title: STATUS_MOVE[app.status](app), detail: app.roleTitle });
  }
  for (const convo of account?.conversations ?? []) {
    if (convo.status !== "reply") continue;
    items.push({ key: `reply-${convo.name}`, icon: MessageSquare, title: `${convo.name} replied`, detail: convo.snippet });
  }
  if (account?.resume && after(account.resume.updatedAt)) {
    items.push({ key: "resume", icon: FileText, title: "Updated their resume", detail: account.resume.headline });
  }
  return items;
}

/* ── the cards ─────────────────────────────────────────────── */

function SheetCard({ id, title, meta, className, children }) {
  return (
    <section aria-labelledby={id} className={cn("phone-card p-5", className)}>
      <div className="mb-3.5 flex items-baseline justify-between gap-3">
        <h3 id={id} className="eyebrow text-ink-2">{title}</h3>
        {meta && <span className="text-[12.5px] text-muted-ink-2">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

const TONE_DOT = { rose: "bg-rose", amber: "bg-amber", violet: "bg-violet", sky: "bg-sky" };

const STATUS_CHIP = {
  reply: "mint",
  sent: "muted",
  draft: "amber",
  warm: "rose",
};

/**
 * The card on Today's hero for whoever is next (frame 04): their major, year
 * and time, name, goal, the agenda and the last session, and Read the brief,
 * which drops to the prep sheet. Dawn's first step rings it.
 */
export function NextUpCard({ appointment, account, position, total }) {
  const start = new Date(appointment.startsAt);
  const latest = latestSubmission(account);
  const last = lastSessionBefore(account, appointment);
  const line = [latest?.major, account?.classYear, clockTime(start)].filter(Boolean).join(" · ");

  return (
    <section aria-label="Next up" data-tour="next-up" className="w-full max-w-[450px]">
      <div className="flex items-baseline justify-between px-1">
        <span className="eyebrow text-ink-2">Next up</span>
        <span className="text-[12.5px] text-muted-ink-2">
          {position} of {total} today
        </span>
      </div>
      <div className="phone-hero mt-2 p-5">
        <div className="flex items-center gap-3">
          <span className="size-12 shrink-0 overflow-hidden rounded-full bg-white">
            <PersonAvatar person={{ name: appointment.studentName, character: appointment.character ?? null }} size={48} />
          </span>
          <div className="min-w-0 leading-tight">
            <div className="text-[13px] text-muted-ink">{line}</div>
            <div className="truncate text-[22px] font-bold tracking-[-0.02em] text-ink">{appointment.studentName}</div>
          </div>
        </div>
        <div className="mt-4 text-[12.5px] text-muted-ink">Goal</div>
        <div className="text-[15px] font-medium text-ink">{latest?.careerGoal ?? "No goal on file yet."}</div>
        {appointment.tags?.length > 0 && (
          <>
            <div className="mt-3 text-[12.5px] text-muted-ink">On the agenda</div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {appointment.tags.map((tag) => (
                <Pill key={tag}>{tag}</Pill>
              ))}
            </div>
          </>
        )}
        <div className="mt-4 flex items-center justify-between gap-3 text-[12.5px]">
          <span className="text-muted-ink">{last ? lastSessionLine(last) : "First session"}</span>
          <a href="#prep-sheet" className="shrink-0 font-semibold text-burgundy hover:underline">
            Read the brief
          </a>
        </div>
      </div>
    </section>
  );
}

/**
 * The prep sheet for the meeting up next (frame 05), built only from that
 * student's records (`account`, GET /advisor/students/{id}): 1 the agenda, 2
 * what changed since the last session, 3 what is on their mind, 4 their goal,
 * 5 the alumni they are talking to and 6 their applications. `live` turns it
 * into the sheet for the meeting under way (frame 08). `now` is in ms.
 */
export function PrepSheet({ appointment, account, live = false, now, onStarted, error }) {
  const start = new Date(appointment.startsAt);
  const first = firstNameOf(appointment.studentName);
  const name = appointment.studentName.toUpperCase();
  const minutes = Math.max(0, Math.ceil((start.getTime() - now) / 60_000));
  let startsIn = `Starts in ${minutes} min`;
  if (minutes === 0) startsIn = `Started at ${clockTime(start)}`;
  else if (minutes >= 60) startsIn = `Starts in ${Math.floor(minutes / 60)} h ${minutes % 60} min`;

  const latest = latestSubmission(account);
  const last = lastSessionBefore(account, appointment);
  const changes = changesSince(account, last?.startsAt ?? null);
  const concerns = account?.concerns ?? [];
  const conversations = account?.conversations ?? [];
  const applications = account?.applications ?? [];

  return (
    <section id="prep-sheet" aria-label="Prep sheet" data-tour="prep-sheet" className="scroll-mt-6">
      <div className="flex flex-wrap items-center gap-5 rounded-[24px] border border-[#cfe3d5] bg-[linear-gradient(135deg,#e3f1e7,#f2f8ee)] p-6">
        <span className="size-[68px] shrink-0 overflow-hidden rounded-full border-2 border-[#2f5d4b] bg-white">
          <PersonAvatar person={{ name: appointment.studentName, character: appointment.character ?? null }} size={64} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="eyebrow text-[#3f6b55]">{live ? "In session now · Prep sheet" : "Up next · Prep sheet"}</div>
          <h2 className="mt-1 text-[30px] leading-[1] font-black tracking-[-0.035em] text-[#13261d] md:text-[40px]">
            {live ? "NOW" : "UP NEXT"}: {name}, {clockTime(start)}
          </h2>
          <p className="mt-2 text-[15px] text-[#2f4d3e]">
            What to know before your {bareTime(start)} with {first}.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5 text-[14px] text-[#1e3d2f]">
          <span className="rounded-full bg-[#2f5d4b] px-2.5 py-0.5 text-[12px] font-semibold text-white">
            {live ? "In session" : "Next"}
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5" aria-hidden="true" />
            {ADVISING_ROOM}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="size-3.5" aria-hidden="true" />
            {live ? `Live since ${clockTime(start)}` : startsIn}
          </span>
          <div className="mt-1 flex items-center gap-2">
            {!live && <StartHuddleButton userId={appointment.studentId} onStarted={onStarted} />}
            <Link
              to={`/advisor/students?student=${appointment.studentId}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline-strong bg-white px-3 text-[13.5px] font-medium text-ink hover:bg-hairline/40"
            >
              <BookUser className="size-3.5" aria-hidden="true" />
              Open record
            </Link>
          </div>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 text-[13.5px] text-rose">{error}</p>}
      {!account && !error && <p className="mt-4 text-[13.5px] text-muted-ink">Loading {first}&apos;s record…</p>}

      {account && (
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <SheetCard id="prep-agenda" title="1. On the agenda" meta="This session">
            {appointment.tags?.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {appointment.tags.map((tag) => (
                  <li
                    key={tag}
                    className="rounded-[12px] border border-[#cfe3d5] bg-[#eef7f0] px-3.5 py-1.5 text-[16px] font-medium text-[#1e3d2f]"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13.5px] text-muted-ink">Nothing on the agenda yet.</p>
            )}
            <div className="mt-4 border-t border-hairline pt-3 text-[13.5px] text-ink-2">
              <div className="flex items-start gap-2">
                <CalendarDays className="mt-0.5 size-3.5 shrink-0 text-muted-ink" aria-hidden="true" />
                <span>{last ? lastSessionLine(last) : `First session with ${first}.`}</span>
              </div>
              {last?.notes && <p className="mt-1.5 pl-5.5 text-[13px] text-muted-ink">{last.notes}</p>}
              <div className="mt-1 text-right">
                <Link to="/advisor?view=sessions" className="text-[12.5px] font-semibold text-burgundy hover:underline">
                  All sessions
                </Link>
              </div>
            </div>
          </SheetCard>

          <SheetCard
            id="prep-since"
            title="2. Since your last session"
            meta={last ? `Since ${shortDate(last.startsAt)}` : "First session"}
          >
            {changes.length === 0 ? (
              <p className="text-[13.5px] text-muted-ink">{last ? "Nothing new since your last session." : "Nothing new yet."}</p>
            ) : (
              <ul className="flex flex-col gap-3.5">
                {changes.map(({ key, icon: Icon, title, detail }) => (
                  <li key={key} className="flex gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-hairline bg-[#f7f6f3] text-ink-2">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 leading-snug">
                      <span className="block text-[14.5px] font-semibold text-ink">{title}</span>
                      {detail && <span className="block text-[13px] text-muted-ink">{detail}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SheetCard>

          <SheetCard
            id="prep-mind"
            title="3. On their mind"
            meta={concerns.length > 0 ? "In their own words" : "Nothing shared yet"}
          >
            <div data-tour="concerns">
              {concerns.length === 0 ? (
                <p className="rounded-[10px] border border-dashed border-hairline-strong p-4 text-[13.5px] text-muted-ink">
                  {first} has not shared anything on their mind yet. This fills in when they say or type their
                  concerns on My Path.
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {concerns.map((concern) => (
                    <li key={concern.title} className="flex gap-2.5">
                      <span
                        aria-hidden="true"
                        className={cn("mt-[7px] size-2 shrink-0 rounded-full", TONE_DOT[concern.tone] ?? "bg-muted-ink-2")}
                      />
                      <span className="leading-snug">
                        <span className="block text-[14.5px] font-semibold text-ink">{concern.title}</span>
                        <span className="block text-[13px] text-muted-ink">{concern.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </SheetCard>

          <SheetCard id="prep-goal" title="4. Goal and fit">
            {latest?.careerGoal ? (
              <>
                <div className="text-[12.5px] text-muted-ink">Goal</div>
                <div className="text-[18px] leading-snug font-semibold text-ink">{latest.careerGoal}</div>
                <div className="mt-2 text-[13.5px] text-ink-2">
                  {[latest.major, latest.gpa != null ? `GPA ${latest.gpa}` : null].filter(Boolean).join(" · ")}
                </div>
                <div className="mt-1 text-[12.5px] text-muted-ink">
                  From the profile {first} submitted {shortDate(latest.createdAt)}.
                </div>
              </>
            ) : (
              <p className="text-[13.5px] text-muted-ink">No goal on file yet.</p>
            )}
          </SheetCard>

          <SheetCard
            id="prep-talking"
            title="5. Talking to"
            meta={conversations.length > 0 ? `${conversations.length} ${conversations.length === 1 ? "alum" : "alumni"}` : undefined}
          >
            {conversations.length === 0 ? (
              <p className="text-[13.5px] text-muted-ink">No alumni conversations yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-hairline">
                {conversations.map((convo) => (
                  <li key={convo.name} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <AlumniIcon name={convo.name} character={convo.character} size={32} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-[14px] font-semibold text-ink">{convo.name}</span>
                      <span className="block truncate text-[12.5px] text-muted-ink">{convo.role}</span>
                    </span>
                    <Pill tone={STATUS_CHIP[convo.status] ?? "muted"}>{convo.statusLabel}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </SheetCard>

          <SheetCard
            id="prep-applications"
            title="6. Applications"
            meta={applications.length > 0 ? `${applications.length} tracked` : undefined}
          >
            {applications.length === 0 ? (
              <p className="text-[13.5px] text-muted-ink">No applications tracked yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-hairline">
                {applications.slice(0, 4).map((app) => {
                  const status = applicationStatus(app.status);
                  return (
                    <li key={app.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <span className="min-w-0 truncate text-[14px] font-semibold text-ink">{app.company}</span>
                      <Pill tone={status.tone}>{status.label}</Pill>
                    </li>
                  );
                })}
                {applications.length > 4 && (
                  <li className="pt-2.5 text-[12.5px] text-muted-ink">{applications.length - 4} more on the record.</li>
                )}
              </ul>
            )}
          </SheetCard>
        </div>
      )}
    </section>
  );
}
