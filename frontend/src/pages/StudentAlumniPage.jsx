import { memo, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { AlumniIcon } from "@/components/character/AlumniIcon";
import { CharacterFigure } from "@/components/character/CharacterFigure";
import { MagnoliaPetals } from "@/components/MagnoliaPetals";
import backdrop from "@/assets/alumni/alumni-backdrop.svg";
import backdropWebp from "@/assets/alumni/alumni-backdrop.webp";
import magnoliaCorner from "@/assets/alumni/magnolia-corner.svg";
import crest from "@/assets/alumni/tulane-crest.svg";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { MessageButton } from "@/components/chat/MessageButton";
import { studentSections, studentShellUser } from "@/components/student/studentNav";
import { LoadError, Pill } from "@/components/PagePanel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useLoad } from "@/hooks/useLoad";
import { useStudentCounts } from "@/hooks/useStudentCounts";
import { fetchMyAlumni, startConversation } from "@/services/studentService";

const MAX_MESSAGE = 500;

const SHIRTS = ["#b9e0c6", "#a7d6b8", "#c7e8d2", "#9fd0b0"];
const FIGURE_HEIGHT = 250;
const PICTURE_RATIO = 240 / 324;
const PLEX = '"IBM Plex Sans", system-ui, sans-serif';
const SERIF = '"Source Serif 4", Georgia, serif';

const STATUS_TONE = { reply: "mint", sent: "sky", draft: "muted", warm: "amber" };

/** The inline "Reach out" form under one alum. */
function ReachOutForm({ alum, onSent, onClose }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const fieldId = `reach-out-${alum.id}`;

  async function send(event) {
    event.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) {
      setError("Write a message first.");
      return;
    }
    if (trimmed.length > MAX_MESSAGE) {
      setError(`Keep it to ${MAX_MESSAGE} characters.`);
      return;
    }
    setError(null);
    setSending(true);
    try {
      onSent(await startConversation(alum.id, trimmed));
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  }

  return (
    <form onSubmit={send} className="mt-2.5 flex flex-col gap-2">
      <Label htmlFor={fieldId} className="text-[12px] font-medium text-ink-2">
        Message to {alum.name}
      </Label>
      <textarea
        id={fieldId}
        rows={3}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        placeholder="Introduce yourself and say what you would like to learn."
        className="rounded-lg border border-hairline-strong bg-white px-2.5 py-2 text-[13px] text-ink focus-visible:ring-[3px] focus-visible:ring-burgundy/25 focus-visible:outline-none"
      />
      <div className="flex items-center gap-2">
        <Button
          type="submit"
          disabled={sending}
          className="h-7 rounded-lg bg-ink text-[11.5px] font-medium hover:bg-ink-2"
        >
          {sending ? "Sending…" : "Send"}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose} className="h-7 rounded-lg text-[11.5px]">
          Cancel
        </Button>
        <span className="ml-auto text-[11px] text-muted-ink-2 tnum">
          {message.trim().length}/{MAX_MESSAGE}
        </span>
      </div>
      {error && <p role="alert" className="text-[12.5px] text-rose">{error}</p>}
    </form>
  );
}

/** Whether an alum matches what was typed: name, job, firm, school or city, in any case. */
function matches(alum, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [alum.name, alum.currentRole, alum.school, alum.city].some((field) =>
    String(field ?? "").toLowerCase().includes(needle),
  );
}

/**
 * The four drawings that stand behind the list. Each one's whole outfit is
 * covered by its clothes mask, so it turns pastel green all the way across
 * (some of the drawings wear black that no mask reaches), and they differ in
 * build and style: a collared shirt, a tee, and two hoodies.
 */
const GROUP_PEEPS = [
  { peepId: 13, skin: "#e3b394" },
  { peepId: 71, skin: "#926349" },
  { peepId: 1, skin: "#f1cdb3" },
  { peepId: 48, skin: "#cf9a7a" },
];

/** Up to four alumni to stand behind the list, each drawn as one of the chosen people. */
function groupOf(alumni) {
  return alumni.slice(0, GROUP_PEEPS.length).map((alum, index) => ({
    id: alum.id,
    character: GROUP_PEEPS[index],
  }));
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
        style={{
          left,
          top: height * 0.585,
          width: crestWidth,
          transform: `rotate(${flip ? 4 : -4}deg)`,
        }}
      />
    </span>
  );
}

/**
 * Four alumni standing just behind the top edge of the list. Decorative.
 * Memoized on its people, so typing in the search box does not redraw them.
 */
const AlumniGroup = memo(function AlumniGroup({ people }) {
  return (
    <div
      data-testid="alumni-group"
      aria-hidden="true"
      className="relative z-[1] mx-auto -mb-[18px] hidden items-end justify-center sm:flex"
    >
      {people.map((person, index) => (
        <div key={person.id} className={index > 0 ? "-ml-6" : undefined}>
          <ShirtFigure
            character={person.character}
            clothes={SHIRTS[index % SHIRTS.length]}
            height={FIGURE_HEIGHT - (index % 2 === 0 ? 0 : 16)}
            flip={index >= people.length / 2}
          />
        </div>
      ))}
    </div>
  );
});

/**
 * The static art behind the page: the magnolia backdrop (a pre-rendered WebP,
 * with the SVG for browsers that cannot read it), the two bottom corners and
 * the fade under the heading. It has no props, so it is never redrawn.
 */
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
          fetchPriority="high"
          draggable={false}
          className="pointer-events-none absolute top-0 left-1/2 h-auto w-full min-w-[1240px] -translate-x-1/2 select-none"
        />
      </picture>
      {/* the bottom magnolias sit on the page's own bottom corners, so they are never cut short */}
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

/** Alumni Center: every alum on Streetcar, where the student stands with each, and a way to reach out. */
export function StudentAlumniPage() {
  const { session, logout } = useAuth();
  const { counts, refresh } = useStudentCounts();
  const { data: alumni, error, setData: setAlumni, reload } = useLoad(fetchMyAlumni);
  const [openId, setOpenId] = useState(null);
  const [query, setQuery] = useState("");
  const listRef = useRef(null);

  function sent(updated) {
    setAlumni((previous) => previous.map((alum) => (alum.id === updated.id ? updated : alum)));
    setOpenId(null);
    refresh();
  }

  function findAlum(event) {
    event.preventDefault();
    listRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    listRef.current?.focus({ preventScroll: true });
  }

  const talkingTo = alumni?.filter((alum) => alum.status).length ?? 0;
  const people = useMemo(() => groupOf(alumni ?? []), [alumni]);
  const shown = useMemo(() => alumni?.filter((alum) => matches(alum, query)) ?? [], [alumni, query]);

  return (
    <AppShell
      sections={studentSections("alumni", counts)}
      user={studentShellUser(session)}
      onSignOut={logout}
      fullBleed
    >
      <MagnoliaPetals />
      <div
        className="relative min-h-screen overflow-hidden px-6 pt-14 pb-16"
        style={{ background: "linear-gradient(180deg, #f2f9f4 0%, #e4f1e8 100%)", fontFamily: PLEX }}
      >
        <AlumniArt />

        <div className="relative z-[2] mx-auto max-w-[760px] text-center">
          <h1
            className="m-0 leading-none font-bold text-[#1f3d31]"
            style={{ fontFamily: SERIF, fontSize: "clamp(52px, 7.2vw, 96px)" }}
          >
            Alumni Center
          </h1>
          <p className="mx-auto mt-3.5 max-w-[640px] text-[clamp(17px,1.6vw,22px)] leading-[1.4] font-medium text-[#2f4a3e]">
            Meet the Tulane grads already doing <b className="text-[#3f8a63]">the job you want.</b>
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
            <div className="mt-[190px]">
              <AlumniGroup people={people} />
            </div>
            <section
              ref={listRef}
              tabIndex={-1}
              aria-label="Alumni"
              className="relative z-[2] mx-auto max-w-[760px] rounded-[20px] border border-[#e3e8e3] bg-white px-[26px] pt-[22px] pb-2.5 shadow-[0_14px_34px_rgba(15,16,17,.08)] focus-visible:outline-none"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[12px] font-semibold tracking-[0.14em] text-[#5b6660] uppercase">Alumni</h2>
                <span className="text-[12.5px] text-muted-ink-2">
                  {`${alumni.length} alumni · talking to ${talkingTo}`}
                </span>
              </div>
              {alumni.length === 0 ? (
                <p className="py-4 text-[13px] text-muted-ink">No alumni on Streetcar yet.</p>
              ) : shown.length === 0 ? (
                <p className="py-4 text-[13.5px] text-muted-ink">No alumni match that search.</p>
              ) : (
                <ul className="mt-2.5 flex flex-col">
                  {shown.map((alum) => (
                    <li key={alum.id} className="flex items-start gap-3.5 border-t border-[#ecebe6] py-3.5">
                      <AlumniIcon name={alum.name} id={alum.id} character={alum.character} size={44} />
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[16px] font-semibold text-ink">
                              {alum.name} &apos;{String(alum.gradYear).slice(-2)}
                            </div>
                            <div className="mt-0.5 text-[14px] text-[#5b6660]">
                              {alum.currentRole} · {alum.school} · {alum.city}
                            </div>
                          </div>
                          {alum.status ? (
                            <div className="flex shrink-0 items-center gap-2">
                              <Pill tone={STATUS_TONE[alum.status]}>{alum.statusLabel}</Pill>
                              <MessageButton alumnusId={alum.id} />
                            </div>
                          ) : (
                            openId !== alum.id && (
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => setOpenId(alum.id)}
                                className="h-[34px] rounded-lg border-[#d5dcd7] px-3.5 text-[13px] font-semibold"
                              >
                                Reach out
                              </Button>
                            )
                          )}
                        </div>
                        {alum.snippet && <p className="mt-1.5 line-clamp-2 text-[12.5px] text-ink-2">{alum.snippet}</p>}
                        {openId === alum.id && (
                          <ReachOutForm alum={alum} onSent={sent} onClose={() => setOpenId(null)} />
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
