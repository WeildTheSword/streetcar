import { memo, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MessageSquare, Search, Users } from "lucide-react";
import backdrop from "@/assets/alumni/alumni-backdrop.svg";
import backdropWebp from "@/assets/alumni/alumni-backdrop.webp";
import magnoliaCorner from "@/assets/alumni/magnolia-corner.svg";
import crest from "@/assets/alumni/tulane-crest.svg";
import { useAuth } from "@/auth/useAuth";
import { useChat } from "@/chat/useChat";
import { NewMessageDialog } from "@/components/chat/NewMessageDialog";
import { AlumniIcon } from "@/components/character/AlumniIcon";
import { CharacterFigure } from "@/components/character/CharacterFigure";
import { MagnoliaPetals } from "@/components/MagnoliaPetals";
import { LoadError, Pill } from "@/components/PagePanel";
import { Button } from "@/components/ui/button";
import { useLoad } from "@/hooks/useLoad";
import { listTime } from "@/lib/chatFormat";
import { cn } from "@/lib/utils";
import { fetchAlumni } from "@/services/advisorService";
import { fetchAdvisorDashboard } from "@/services/api";
import { fetchMyAlumni } from "@/services/studentService";

const SHIRTS = ["#b9e0c6", "#a7d6b8", "#c7e8d2", "#9fd0b0"];
const FIGURE_HEIGHT = 250;
const PICTURE_RATIO = 240 / 324;
const PLEX = '"IBM Plex Sans", system-ui, sans-serif';
const SERIF = '"Source Serif 4", Georgia, serif';
const STATUS_TONE = { reply: "mint", sent: "sky", draft: "muted", warm: "amber" };

/**
 * The four drawings that stand behind the list, each in a pastel green outfit
 * its clothes mask covers all the way across: a collared shirt, a tee and two hoodies.
 */
const GROUP_PEEPS = [
  { peepId: 13, skin: "#e3b394" },
  { peepId: 71, skin: "#926349" },
  { peepId: 1, skin: "#f1cdb3" },
  { peepId: 48, skin: "#cf9a7a" },
];

/** "Anna Chen '22", or the name alone when the class year is missing. */
const withClass = (alum) => (alum.gradYear ? `${alum.name} '${String(alum.gradYear).slice(-2)}` : alum.name);

/** Whether an alum matches what was typed: name, job, firm, school or city, in any case. */
function matches(alum, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [alum.name, alum.currentRole, alum.school, alum.city].some((field) =>
    String(field ?? "").toLowerCase().includes(needle),
  );
}

/** One alum standing in a pastel green shirt, with the Tulane crest on the pocket. */
function ShirtFigure({ character, clothes, height, flip }) {
  const width = Math.round(height * PICTURE_RATIO);
  const crestWidth = height * 0.11;
  const left = flip ? width - width * 0.615 - crestWidth : width * 0.615;
  return (
    <span className="relative block shrink-0 [contain:paint]" style={{ width, height }}>
      <span className="absolute inset-0" style={flip ? { transform: "scaleX(-1)" } : undefined}>
        <CharacterFigure character={{ ...character, clothes }} size={height} />
      </span>
      <img
        src={crest}
        alt=""
        draggable={false}
        className="absolute"
        style={{ left, top: height * 0.585, width: crestWidth, transform: `rotate(${flip ? 4 : -4}deg)` }}
      />
    </span>
  );
}

/** Up to four alumni standing just behind the top edge of the list. Decorative, and memoized so typing does not redraw them. */
const AlumniGroup = memo(function AlumniGroup({ count }) {
  const people = GROUP_PEEPS.slice(0, count);
  return (
    <div aria-hidden="true" className="relative z-[1] mx-auto -mb-[18px] hidden items-end justify-center sm:flex">
      {people.map((character, index) => (
        <div key={character.peepId} className={index > 0 ? "-ml-6" : undefined}>
          <ShirtFigure
            character={character}
            clothes={SHIRTS[index % SHIRTS.length]}
            height={FIGURE_HEIGHT - (index % 2 === 0 ? 0 : 16)}
            flip={index >= people.length / 2}
          />
        </div>
      ))}
    </div>
  );
});

/** The magnolia backdrop, the two bottom corners and the fade under the heading. No props, so never redrawn. */
const AlumniArt = memo(function AlumniArt() {
  return (
    <>
      <picture>
        <source srcSet={backdropWebp} type="image/webp" />
        <img
          src={backdrop}
          alt=""
          aria-hidden="true"
          width={1280}
          height={1310}
          decoding="async"
          draggable={false}
          className="pointer-events-none absolute top-0 left-1/2 h-auto w-full min-w-[1240px] -translate-x-1/2 select-none"
        />
      </picture>
      <img
        src={magnoliaCorner}
        alt=""
        aria-hidden="true"
        decoding="async"
        draggable={false}
        data-testid="magnolia-corner"
        className="pointer-events-none absolute bottom-0 left-0 w-[300px] select-none"
      />
      <img
        src={magnoliaCorner}
        alt=""
        aria-hidden="true"
        decoding="async"
        draggable={false}
        data-testid="magnolia-corner"
        className="pointer-events-none absolute right-0 bottom-0 w-[300px] -scale-x-100 select-none"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[400px]"
        style={{ background: "linear-gradient(180deg, rgba(241,248,243,.97) 55%, rgba(241,248,243,0) 100%)" }}
      />
    </>
  );
});

/** A white card of alumni rows under its small-capitals heading. */
function ListCard({ title, meta, children }) {
  return (
    <section
      aria-label={title}
      className="relative z-[2] mx-auto w-full max-w-[820px] rounded-[20px] border border-[#e3e8e3] bg-white px-[26px] pt-[22px] pb-2.5 shadow-[0_14px_34px_rgba(15,16,17,.08)]"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[12px] font-semibold tracking-[0.14em] text-[#5b6660] uppercase">{title}</h3>
        {meta && <span className="text-[12.5px] text-muted-ink-2">{meta}</span>}
      </div>
      <ul className="mt-2.5 flex flex-col">{children}</ul>
    </section>
  );
}

/** A green pill under a row, as the advisor's extras draw them. */
function GreenPill({ muted = false, children }) {
  return (
    <span
      className={cn(
        "mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold",
        muted ? "bg-[#f0efeb] text-muted-ink" : "bg-[#e3f1e7] text-[#2f5d4b]",
      )}
    >
      <Users className="size-3.5" aria-hidden="true" />
      {children}
    </span>
  );
}

/** The buttons at the end of a row: Introduce a student for an advisor, then Message. */
function RowActions({ alum, advisor, onMessage, onIntroduce }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function message() {
    setBusy(true);
    setFailed(false);
    try {
      await onMessage(alum);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <span className="flex shrink-0 flex-wrap items-center justify-end gap-2">
      {advisor && (
        <Button
          type="button"
          size="sm"
          onClick={() => onIntroduce(alum)}
          className="border-[#2f5d4b] bg-[#2f5d4b] text-white hover:bg-[#264d3e]"
        >
          <Users className="size-3.5" aria-hidden="true" />
          Introduce a student
        </Button>
      )}
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={message}>
        <MessageSquare className="size-3.5" aria-hidden="true" />
        Message
      </Button>
      {failed && <span role="alert" className="text-[12px] text-rose">Could not open the chat.</span>}
    </span>
  );
}

/**
 * One alum: name and class year, role, school and city; where a conversation
 * exists, its time, unread dot, status pill and last message; and for an
 * advisor, how many students are talking to them.
 */
function AlumRow({ alum, convo, advisor, onMessage, onIntroduce }) {
  const last = convo?.lastMessage;
  const snippet = last ? `${last.mine ? "You: " : ""}${last.body}` : alum.snippet;
  const unread = convo?.unreadCount ?? 0;
  return (
    <li className="flex items-start gap-3.5 border-t border-[#ecebe6] py-3.5">
      <AlumniIcon name={alum.name} id={alum.id} character={alum.character} size={44} />
      <div className="min-w-0 flex-1 leading-tight">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[16px] font-semibold text-ink">
              {unread > 0 && (
                <span role="img" aria-label={`${unread} unread`} className="size-[8px] shrink-0 rounded-full bg-burgundy" />
              )}
              <span>{withClass(alum)}</span>
            </div>
            <div className="mt-0.5 text-[14px] text-[#5b6660]">
              {[alum.currentRole, alum.school, alum.city].filter(Boolean).join(" · ")}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {last && <span className="text-[12.5px] text-muted-ink-2 tnum">{listTime(last.sentAt)}</span>}
            {alum.statusLabel && <Pill tone={STATUS_TONE[alum.status]}>{alum.statusLabel}</Pill>}
            <RowActions alum={alum} advisor={advisor} onMessage={onMessage} onIntroduce={onIntroduce} />
          </div>
        </div>
        {snippet && (
          <p className={cn("mt-1.5 line-clamp-2 text-[12.5px]", unread > 0 ? "font-semibold text-ink" : "text-ink-2")}>
            {snippet}
          </p>
        )}
        {advisor && (
          <GreenPill muted={!(alum.studentCount > 0)}>
            {alum.studentCount > 0 ? `Students talking to them: ${alum.studentCount}` : "No students talking to them yet"}
          </GreenPill>
        )}
      </div>
    </li>
  );
}

/** A recent role change from the alumni radar, matched against the students; its buttons once the alum is found. */
function RoleChangeRow({ row, alum, onMessage, onIntroduce }) {
  return (
    <li className="flex items-start gap-3.5 border-t border-[#ecebe6] py-3.5">
      <AlumniIcon name={row.name} id={alum?.id} character={row.character} size={44} />
      <div className="min-w-0 flex-1 leading-tight">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[16px] font-semibold text-ink">{row.name}</div>
            <div className="mt-0.5 text-[14px] text-[#5b6660]">{`Now ${row.newRole}`}</div>
          </div>
          {alum && <RowActions alum={alum} advisor onMessage={onMessage} onIntroduce={onIntroduce} />}
        </div>
        <GreenPill>{`Matches ${row.matchLabel}`}</GreenPill>
      </div>
    </li>
  );
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** The alumni radar's rows, or none when the console cannot be read: role changes are an extra, not the page. */
async function loadRoleChanges(profileId) {
  try {
    const dashboard = await fetchAdvisorDashboard(profileId);
    return dashboard?.alumniRadar ?? [];
  } catch {
    return [];
  }
}

/**
 * The Alumni Center inside Messages (SCRUM-212), for a student or an advisor.
 * `variant="page"` fills Messages > Alumni: a student sees Your alumni
 * conversations, then New to you; an advisor sees their alumni conversations,
 * Recent role changes (the alumni radar) and every alum, with Introduce a
 * student. `variant="panel"` sits beside a student's inbox as one Alumni list.
 * Every row's Message opens (or creates) the thread and goes to it under
 * Alumni. The rows come from the alumni endpoints; the conversations, unread
 * dots and last messages from the live chat.
 */
export function AlumniCenter({ role, variant = "page" }) {
  const advisor = role === "ADVISOR";
  const page = variant === "page";
  const navigate = useNavigate();
  const { session } = useAuth();
  const { conversations, start, send } = useChat();
  const { data: alumni, error, reload } = useLoad(advisor ? fetchAlumni : fetchMyAlumni);
  const { data: radar } = useLoad(() => (advisor ? loadRoleChanges(session?.profileId) : Promise.resolve([])));
  const [query, setQuery] = useState("");
  const [introducing, setIntroducing] = useState(null);
  const listRef = useRef(null);

  const convoFor = useMemo(() => {
    const byUser = new Map(
      (conversations ?? []).filter((c) => c.other?.role === "ALUMNI").map((c) => [c.other.userId, c]),
    );
    return (alum) => byUser.get(alum.id) ?? null;
  }, [conversations]);

  const shown = useMemo(() => alumni?.filter((alum) => matches(alum, query)) ?? [], [alumni, query]);
  const talking = shown
    .filter((alum) => alum.status || convoFor(alum))
    .sort((a, b) => (convoFor(b)?.updatedAt ?? "").localeCompare(convoFor(a)?.updatedAt ?? ""));
  const notYet = shown.filter((alum) => !talking.includes(alum));
  const allTalking = alumni?.filter((alum) => alum.status || convoFor(alum)) ?? [];
  const newReplies = talking.filter((alum) => convoFor(alum)?.unreadCount > 0).length;
  const byClassName = new Map((alumni ?? []).map((alum) => [withClass(alum), alum]));
  const roleChanges = (radar ?? []).filter((row) => row.matches > 0 && matches({ ...row, currentRole: row.newRole }, query));

  async function message(alum) {
    const summary = await start({ alumnusId: alum.id });
    navigate(`/messages/${summary.id}?in=alumni`);
  }

  async function introduce(student, text) {
    const summary = await start({ alumnusId: introducing.id });
    await send(summary.id, text);
    navigate(`/messages/${summary.id}?in=alumni`);
  }

  function findAlum(event) {
    event.preventDefault();
    listRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }

  const rowProps = { advisor, onMessage: message, onIntroduce: setIntroducing };
  const row = (alum) => <AlumRow key={alum.id} alum={alum} convo={convoFor(alum)} {...rowProps} />;
  const Heading = page ? "h1" : "h2";

  return (
    <section
      aria-label="Alumni Center"
      className={cn("relative overflow-hidden px-6 pb-16", page ? "min-h-screen pt-14" : "h-full min-h-[640px] pt-10")}
      style={{ background: "linear-gradient(180deg, #f2f9f4 0%, #e4f1e8 100%)", fontFamily: PLEX }}
    >
      {page && <MagnoliaPetals />}
      <AlumniArt />

      <div className="relative z-[2] mx-auto max-w-[760px] text-center">
        <Heading
          className="m-0 leading-none font-bold text-[#1f3d31]"
          style={{ fontFamily: SERIF, fontSize: page ? "clamp(52px, 7.2vw, 96px)" : "clamp(44px, 5vw, 72px)" }}
        >
          Alumni Center
        </Heading>
        <p className="mx-auto mt-3.5 max-w-[640px] text-[clamp(17px,1.6vw,22px)] leading-[1.4] font-medium text-[#2f4a3e]">
          {advisor ? "Tulane grads already doing " : "Meet the Tulane grads already doing "}
          <b className="text-[#3f8a63]">{advisor ? "the jobs your students want." : "the job you want."}</b>
        </p>
        <form
          onSubmit={findAlum}
          role="search"
          className="mx-auto mt-[22px] flex h-14 w-full max-w-[560px] items-center gap-2.5 rounded-2xl border border-[#cfe0d5] bg-white py-0 pr-2 pl-[18px] shadow-[0_10px_26px_rgba(31,61,49,.08)]"
        >
          <Search className="size-[18px] shrink-0 text-[#5b6660]" strokeWidth={2.2} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search alumni"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by firm, role or city"
            className="min-w-0 flex-1 bg-transparent text-left text-[16px] text-[#0f1011] outline-none placeholder:text-[#7a8a82]"
          />
          <button
            type="submit"
            className="h-[42px] shrink-0 rounded-[11px] bg-[#2f5d4b] px-[18px] text-[15px] font-semibold text-white transition-colors hover:bg-[#274d3e] focus-visible:ring-[3px] focus-visible:ring-[#2f5d4b]/30 focus-visible:outline-none"
          >
            Find an alum
          </button>
        </form>
      </div>

      {error && <LoadError className="relative z-[2] mx-auto mt-10 max-w-[760px]" message={error} onRetry={reload} />}
      {!alumni && !error && (
        <p className="relative z-[2] mt-10 text-center text-[13.5px] text-[#5b6660]">Loading alumni…</p>
      )}

      {alumni && (
        <>
          <div className={page ? "mt-[190px]" : "mt-[120px]"}>
            <AlumniGroup count={Math.min(alumni.length, GROUP_PEEPS.length)} />
          </div>
          <div ref={listRef} className="flex flex-col gap-6">
            {alumni.length === 0 && (
              <p className="relative z-[2] text-center text-[13.5px] text-muted-ink">No alumni on Streetcar yet.</p>
            )}
            {alumni.length > 0 && shown.length === 0 && roleChanges.length === 0 && (
              <p className="relative z-[2] text-center text-[13.5px] text-muted-ink">No alumni match that search.</p>
            )}

            {!page && shown.length > 0 && (
              <ListCard title="Alumni" meta={`${plural(alumni.length, "alum", "alumni")} · talking to ${allTalking.length}`}>
                {[...talking, ...notYet].map(row)}
              </ListCard>
            )}

            {page && talking.length > 0 && (
              <ListCard
                title="Your alumni conversations"
                meta={`${plural(talking.length, "conversation", "conversations")} · ${newReplies} new`}
              >
                {talking.map(row)}
              </ListCard>
            )}

            {page && advisor && roleChanges.length > 0 && (
              <ListCard title="Recent role changes" meta="Matched against open student tracks">
                {roleChanges.map((change) => (
                  <RoleChangeRow
                    key={change.name}
                    row={change}
                    alum={byClassName.get(change.name)}
                    onMessage={message}
                    onIntroduce={setIntroducing}
                  />
                ))}
              </ListCard>
            )}

            {page && !advisor && notYet.length > 0 && (
              <ListCard title="New to you" meta={`${plural(notYet.length, "alum", "alumni")} you have not written to`}>
                {notYet.map(row)}
              </ListCard>
            )}

            {page && advisor && shown.length > 0 && (
              <ListCard
                title="Alumni"
                meta={`${plural(alumni.length, "alum", "alumni")} · ${alumni.reduce((sum, alum) => sum + (alum.studentCount || 0), 0)} students talking to them`}
              >
                {shown.map(row)}
              </ListCard>
            )}
          </div>
        </>
      )}

      {advisor && (
        <NewMessageDialog
          open={introducing != null}
          onOpenChange={(open) => !open && setIntroducing(null)}
          introduceTo={introducing && { ...introducing, userId: introducing.id }}
          onIntroduce={introduce}
        />
      )}
    </section>
  );
}
