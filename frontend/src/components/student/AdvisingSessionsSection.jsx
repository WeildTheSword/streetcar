import { useChat } from "@/chat/useChat";
import { MessageButton } from "@/components/chat/MessageButton";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { useNow } from "@/hooks/useNow";
import { Pill } from "@/components/PagePanel";
import { ADVISING_ROOM, firstNameOf } from "@/lib/advisingMeeting";
import { isOver, startOf } from "@/lib/countdown";

const midnight = (t) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** "Dec 7, 11:30 AM", with the year when `withYear`. */
const stamp = (start, withYear) =>
  start.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
    hour: "numeric",
    minute: "2-digit",
  });

/** An upcoming session: "Today, Dec 7, 11:30 AM · Goldring-Woldenberg 340". */
function upcomingWhen(start, now) {
  const days = Math.round((midnight(start) - midnight(now)) / 86_400_000);
  const day = days === 0 ? "Today" : days === 1 ? "Tomorrow" : start.toLocaleDateString("en-US", { weekday: "short" });
  return `${day}, ${stamp(start, start.getFullYear() !== new Date(now).getFullYear())} · ${ADVISING_ROOM}`;
}

/** Splits the appointments at `now`: still to come or under way soonest first, the rest most recent first. */
function split(appointments, now) {
  const timed = appointments.map((appointment) => ({ appointment, start: startOf(appointment) })).filter((t) => t.start);
  return {
    upcoming: timed.filter((t) => !isOver(t.start, now)).sort((a, b) => a.start - b.start),
    past: timed.filter((t) => isOver(t.start, now)).sort((a, b) => b.start - a.start),
  };
}

/**
 * The student's advisor: who the sessions are with, else the advisor they
 * have a conversation with. Null when neither says.
 */
function advisorOf(timed, conversations) {
  const booked = timed.find((t) => t.appointment.withId != null)?.appointment;
  if (booked) return { userId: booked.withId, name: booked.withName, character: booked.withCharacter ?? null };
  const other = (conversations ?? []).find((c) => c.other?.role === "ADVISOR")?.other;
  return other ? { userId: other.userId, name: other.name, character: other.character ?? null } : null;
}

function Tags({ tags }) {
  if (!tags?.length) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <Pill key={tag}>{tag}</Pill>
      ))}
    </div>
  );
}

function Card({ title, meta, children }) {
  return (
    <section aria-label={title} className="phone-card p-5">
      <div className="mb-3.5 flex items-baseline justify-between gap-3">
        <h3 className="eyebrow">{title}</h3>
        <span className="text-[12.5px] text-muted-ink-2">{meta}</span>
      </div>
      {children}
    </section>
  );
}

/**
 * My Path's Advising sessions (frame 20), where the pill's All sessions
 * lands (`#sessions`): the sessions with the advisor, upcoming (one under way
 * included) and past, each with its tags, and Message <advisor>, which opens
 * or starts the thread through the chat service. `appointments` is null while
 * they load; `error` says they could not be read; `now` fixes the time.
 */
export function AdvisingSessionsSection({ appointments, error, now: given }) {
  const { conversations } = useChat();
  // the clock moves on, so a session that ends moves from Upcoming to Past
  const ticking = useNow();
  const now = given ?? ticking;
  const { upcoming, past } = split(appointments ?? [], now);
  const advisor = advisorOf([...upcoming, ...past], conversations);
  const first = advisor ? firstNameOf(advisor.name) : null;
  const heading = `SESSIONS WITH ${first ? first.toUpperCase() : "YOUR ADVISOR"}.`;

  return (
    <section id="sessions" data-tour="sessions" aria-labelledby="sessions-title" className="scroll-mt-6">
      <div className="flex items-baseline justify-between gap-3">
        <p className="eyebrow">Advising sessions</p>
        {appointments && (
          <span className="text-[13px] text-muted-ink">
            {upcoming.length} booked · {past.length} past
          </span>
        )}
      </div>
      <h2 id="sessions-title" className="mt-2 text-[clamp(32px,4vw,44px)] leading-none font-black tracking-[-0.045em] text-ink">
        {heading}
      </h2>

      {error && (
        <p role="alert" className="mt-5 text-[14px] text-rose">
          {error}
        </p>
      )}
      {!appointments && !error && <p className="mt-5 text-[14px] text-muted-ink">Loading your sessions…</p>}

      {appointments && (
        <div className="mt-5 grid items-start gap-5 md:grid-cols-2">
          <Card title="Upcoming" meta={`${upcoming.length} booked`}>
            {upcoming.length === 0 ? (
              <p className="text-[13.5px] text-muted-ink">Nothing booked. Your advisor schedules sessions from their console.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {upcoming.map(({ appointment, start }) => (
                  <li key={appointment.id} className="flex items-start gap-3">
                    <PersonAvatar person={{ name: appointment.withName, character: appointment.withCharacter ?? null }} size={48} />
                    <div className="min-w-0 leading-tight">
                      <div className="text-[16px] font-semibold text-ink">{appointment.withName}</div>
                      <div className="mt-0.5 text-[13px] text-muted-ink tnum">{upcomingWhen(start, now)}</div>
                      <Tags tags={appointment.tags} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {advisor?.userId != null && (
              <div className="mt-4">
                <MessageButton userId={advisor.userId} label={`Message ${first}`} variant="default" size="default" />
              </div>
            )}
          </Card>

          <Card title="Past" meta={`${past.length} ${past.length === 1 ? "session" : "sessions"}`}>
            {past.length === 0 ? (
              <p className="text-[13.5px] text-muted-ink">No past sessions yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-hairline">
                {past.map(({ appointment, start }) => (
                  <li key={appointment.id} className="py-3 leading-tight first:pt-0 last:pb-0">
                    <div className="text-[14px] font-semibold text-ink">{appointment.withName}</div>
                    <div className="mt-0.5 text-[12.5px] text-muted-ink tnum">{stamp(start, true)}</div>
                    <Tags tags={appointment.tags} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </section>
  );
}
