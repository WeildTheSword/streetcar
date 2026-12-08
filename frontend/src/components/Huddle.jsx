import { faceCrop } from "@/components/character/faceCrop";
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { GradientAvatar } from "@outpacelabs/avatars";
import { Check, DotsThree, Microphone, MicrophoneSlash } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { AuthContext } from "@/auth/authContext";
import { useNow } from "@/hooks/useNow";
import { clockTime, firstNameOf } from "@/lib/advisingMeeting";
import { fetchHuddle, joinHuddle, leaveHuddle } from "@/services/huddleService";
import { MASKS, PICTURES } from "@/components/character/peeps";

/* ══ Huddle ════════════════════════════════════════════════
   A voice room with two people in it. Join and your orb pops in
   beside theirs, the others shuffle up to make room, and a sound
   wave plays in the middle of whoever is talking; leave and the room closes up
   again.

   Bencho's Huddle (MIT, bencho.dev/licence), wired to Streetcar for
   SCRUM-163: the two people are an appointment's advisor and student,
   read from GET /me/huddle while their session is under way, and it
   sits at the very top of the signed-in shell for both of them. There
   is no audio, so "talking" is whoever has joined, in turn, and Mute
   only keeps the wave off you.

   ── THE ROOM MAKES ROOM ───────────────────────────────────
   The orbs are a row that lays itself out, and each one animates its
   own change of place. So a fourth arriving is not a fourth being
   placed: it is three moving over and one growing into the gap they
   leave, and it leaving is the same thing backwards. Who is talking
   only shows while you are in the room; before that nobody is marked
   as talking and nothing runs. */

/* how often the other side's arrival is looked for, ms */
export const HUDDLE_POLL_MS = 4000;

/* ── inlined from site/orb ──────────────────────── */
/* ══ the orb ═══════════════════════════════════════════════
   A voice, drawn. Lifted out of Sounds.tsx when the overlay
   arrived and needed the same disc at three times the size —
   one file, because the alternative is two hue tables that
   agree until somebody retunes a note.

   Everything here is derived from VOICES. Nothing about a
   sound is written down twice. */

function family(hue) {
  return [hsl(hue, 88, 64), hsl(hue + 34, 84, 58), hsl(hue - 20, 90, 68)];
}

/* hsl to hex, because the library takes hex and the palette
   above is reasoned about in degrees */
function hsl(h, s, l) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n) => {
    const k = (n + ((h % 360) + 360) / 30) % 12;
    const v = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * v)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}


/* Someone's character, drawn as the phone's CharacterFigure draws it:
   the picture, then a mask for the skin and one for the clothes laid
   over it, each filled with its colour so the lines stay. A part with
   no colour stays white and gets no mask. Head and shoulders show
   through the orb. Without a character, a peach orb seeded by their
   name, as the source draws you (2026-11-21). */
/* Cut to that drawing's own face square (faceCrop), as a share of the orb. */
function orbSpot(peepId) {
  const face = faceCrop(peepId);
  const pct = (n) => `${(n / face.size) * 100}%`;
  return { left: pct(-face.x), top: pct(-face.y), width: pct(240) };
}

function Face({ person }) {
  const c = person.character;
  if (!c) {
    return <GradientAvatar seed={person.name} size={52} radius={0} colors={family(22)} />;
  }
  return (
    <span className="hdl-figure" data-testid="huddle-character" data-peep={c.peepId} style={orbSpot(c.peepId)}>
      <img src={PICTURES[c.peepId]} alt="" draggable={false} />
      {["skin", "clothes"].map((part) =>
        c[part] ? (
          <i
            key={part}
            className="hdl-tint"
            style={{
              backgroundColor: c[part],
              maskImage: `url(${MASKS[part][c.peepId]})`,
              WebkitMaskImage: `url(${MASKS[part][c.peepId]})`,
            }}
          />
        ) : null,
      )}
    </span>
  );
}

/** The next person the wave lands on, as the source picks: one or two along, never on you while muted. */
function nextTalker(t, count, me, muted) {
  if (count === 0) return -1;
  let n = (t + 1 + Math.floor(Math.random() * 2)) % count;
  if (muted && n === me) n = count > 1 ? 0 : -1;
  return n;
}

/* How many meeting pills are on the page. While one is, the shell's banner
   steps aside (and stops reading), so the huddle shows once, in the pill. */
let pillHosts = 0;
const hostListeners = new Set();
const subscribeHosts = (listener) => {
  hostListeners.add(listener);
  return () => hostListeners.delete(listener);
};
const hostCount = () => pillHosts;
const announceHosts = () => hostListeners.forEach((listener) => listener());

/* the roles a huddle can be held with: an advisor's students, and alumni since SCRUM-216 */
const HUDDLE_ROLES = ["STUDENT", "ADVISOR", "ALUMNI"];

const pad = (n) => String(n).padStart(2, "0");

/** How long the session has run, "HH:MM:SS", never below zero. */
function elapsed(startsAt, now) {
  const seconds = Math.max(0, Math.floor((now - new Date(startsAt).getTime()) / 1000));
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}

/**
 * The huddle of the signed-in user's appointment under way, or nothing when
 * there is none. Polls GET /me/huddle so each side sees the other arrive.
 *
 * `variant="pill"` draws it as the advisor's meeting pill on Today (frame 08):
 * who is here, since when, a live timer, Join, Mute, More, Leave and, given
 * `onFinish`, Finish meeting, which hands the huddle back. While a pill is
 * mounted the shell's banner hides. `onChange` hears each huddle read (or
 * null), and a new `adopt` ({ huddle }) shows that huddle at once, as when the
 * page has just started or finished one.
 */
export function Huddle({ pollMs = HUDDLE_POLL_MS, variant = "dock", onFinish, onChange, adopt }) {
  const pill = variant === "pill";
  useEffect(() => {
    if (!pill) return undefined;
    pillHosts += 1;
    announceHosts();
    return () => {
      pillHosts -= 1;
      announceHosts();
    };
  }, [pill]);
  const hosts = useSyncExternalStore(subscribeHosts, hostCount, hostCount);
  const stepAside = !pill && hosts > 0;
  const now = useNow(pill ? 1000 : 60_000);

  /* students, advisors and alumni have huddles; anyone signed out reads nothing */
  const session = useContext(AuthContext)?.session;
  const token = session && HUDDLE_ROLES.includes(session.role) && !stepAside ? session.token : null;
  /* what was read, and for whose session, so another person's never shows */
  const [read, setRead] = useState({ token: null, huddle: null });
  const huddle = token && read.token === token ? read.huddle : null;
  const setHuddle = (update) =>
    setRead((r) => ({ token, huddle: typeof update === "function" ? update(r.token === token ? r.huddle : null) : update }));
  const [talking, setTalking] = useState(0);
  const [mutedChoice, setMuted] = useState(false);
  /* a join or leave on its way: a read that crosses it is stale */
  const busy = useRef(false);

  /* a huddle the page hands over shows at once, ahead of the next read */
  const [adopted, setAdopted] = useState(null);
  if (adopt && adopt !== adopted) {
    setAdopted(adopt);
    if (token) setRead({ token, huddle: adopt.huddle ?? null });
  }

  /* the page hears which huddle is live, each time that changes */
  const heard = useRef(onChange);
  useEffect(() => {
    heard.current = onChange;
  });
  const liveId = huddle?.appointmentId ?? null;
  useEffect(() => {
    heard.current?.(huddle);
    // Only a different appointment (or none) is news; a join or leave is not.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [liveId]);

  /* who is in the room, read again every few seconds. A failed read keeps
     what was last seen; the next one tries again */
  useEffect(() => {
    if (!token) return undefined;
    let live = true;
    const look = () =>
      Promise.resolve()
        .then(fetchHuddle)
        .then((next) => live && !busy.current && setRead({ token, huddle: next ?? null }))
        .catch(() => {});
    look();
    const id = window.setInterval(look, pollMs);
    return () => {
      live = false;
      window.clearInterval(id);
    };
  }, [pollMs, token]);

  const joined = Boolean(huddle?.you.joined);
  /* the other person first, if they are in; you last, once you are */
  const people = huddle ? [huddle.with, huddle.you].filter((p) => p.joined) : [];
  const me = joined ? people.length - 1 : -1;
  const roster = people.map((p) => p.id).join(",");
  const count = people.length;
  /* Mute only means something while you are in */
  const muted = joined && mutedChoice;

  /* while you are muted the wave never lands on you; with nobody else
     in, it lands on nobody */
  useEffect(() => {
    if (!joined) return undefined;
    const id = window.setInterval(() => setTalking((t) => nextTalker(t, count, me, muted)), 1700);
    return () => window.clearInterval(id);
  }, [joined, count, me, muted]);
  const speaking = muted && talking === me ? (me > 0 ? 0 : -1) : talking;

  if (!huddle) return null;

  /* the click shows at once; the answer, or the next read, settles it */
  const toggle = () => {
    const going = !joined;
    busy.current = true;
    setMuted(false);
    setTalking(0);
    setHuddle((h) => h && { ...h, you: { ...h.you, joined: going } });
    Promise.resolve()
      .then(going ? joinHuddle : leaveHuddle)
      .then((next) => setHuddle(next ?? null))
      .catch(() => {})
      .finally(() => { busy.current = false; });
  };

  if (pill) {
    const first = firstNameOf(huddle.with.name);
    const here = huddle.with.joined;
    const live = elapsed(huddle.startsAt, now);
    return (
      <section
        aria-label="Huddle"
        data-variant="pill"
        data-live={joined || undefined}
        className="relative flex flex-wrap items-center gap-3 rounded-[28px] border border-[#d3e6d8] bg-[linear-gradient(135deg,#e3f1e7,#f2f8ee)] py-2 pr-2.5 pl-2"
      >
        <span className="hdl-orb size-10 shrink-0 bg-white">
          <Face person={huddle.with} />
        </span>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="font-[Georgia,serif] text-[19px] font-bold text-[#1e3d2f]">
            {here ? `${first} is here` : `Waiting for ${first}`}
          </span>
          <span className="text-[14px] text-[#2f4d3e]">Session under way since {clockTime(new Date(huddle.startsAt))}</span>
        </div>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <span
            role="timer"
            aria-label={`Live ${live}`}
            className="flex items-center gap-1.5 text-[12.5px] font-bold tracking-[0.12em] text-[#1f7a4d] tabular-nums"
          >
            <span aria-hidden="true">LIVE {live}</span>
          </span>
          {joined && (
            <button
              type="button"
              aria-pressed={muted}
              aria-label={muted ? "Unmute" : "Mute"}
              onClick={() => setMuted(!muted)}
              className="grid size-[34px] place-items-center rounded-full border border-[#cfe3d5] bg-white text-[#1e3d2f]"
            >
              {muted ? <MicrophoneSlash size={16} weight="fill" aria-hidden="true" /> : <Microphone size={16} weight="fill" aria-hidden="true" />}
            </button>
          )}
          {joined && (
            <button
              type="button"
              aria-label="More options"
              onClick={() => void 0}
              className="grid size-[34px] place-items-center rounded-full border border-[#cfe3d5] bg-white text-[#1e3d2f]"
            >
              <DotsThree size={18} weight="bold" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={toggle}
            className="h-[34px] rounded-full bg-[#2f5d4b] px-3.5 text-[13.5px] font-medium text-white hover:bg-[#264d3e]"
          >
            {joined ? "Leave" : "Join huddle"}
          </button>
          {onFinish && (
            <button
              type="button"
              onClick={() => onFinish(huddle)}
              className="flex h-[34px] items-center gap-1.5 rounded-full bg-ink px-3.5 text-[13.5px] font-medium text-white hover:bg-ink-2"
            >
              <Check size={14} weight="bold" aria-hidden="true" />
              Finish meeting
            </button>
          )}
        </span>
      </section>
    );
  }

  return (
    <div className="hdl-dock">
      <MotionConfig reducedMotion="user">
        <section className="hdl" data-live={joined || undefined} aria-label="Huddle" style={{ width: 300 }}>
          <div className="hdl-head">
            <span className="hdl-title">Huddle</span>
          </div>
          <p className="hdl-with">Your session with {huddle.with.name}</p>
          <div className="hdl-room">
            <AnimatePresence initial={false} mode="popLayout">
              {people.map((p, i) => (
                <motion.div
                  key={p.id}
                  layout
                  /* only when someone joins or leaves (2026-11-22). Left to
                     measure on every render, a block that MOVED (the overlay's
                     panel folding, the wall reflowing) read as the people
                     moving, and they sprang after it on their own */
                  layoutDependency={roster}
                  className="hdl-person"
                  data-testid="huddle-person"
                  data-talking={speaking === i || undefined}
                  data-muted={(i === me && muted) || undefined}
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.4, transition: { duration: 0.16 } }}
                  transition={{ type: "spring", stiffness: 500, damping: 18 }}
                >
                  <span className="hdl-orb">
                    <Face person={p} />
                    {/* a small sound wave in the middle of whoever is talking */}
                    <span className="hdl-wave" aria-hidden="true"><i /><i /><i /><i /></span>
                  </span>
                  <span className="hdl-name">{i === me ? "You" : p.name}</span>
                </motion.div>
              ))}
            </AnimatePresence>
            {people.length === 0 && <span className="hdl-empty">Nobody has joined yet</span>}
          </div>
          {/* once you are in, a round mute key and a round more key sit beside Leave */}
          <div className="hdl-keys">
            {joined && (
              <button type="button" className="hdl-go hdl-mute" data-muted={muted || undefined} aria-pressed={muted} aria-label={muted ? "Unmute" : "Mute"} onClick={() => { setMuted(!muted); }}>
                <span key={muted ? "u" : "m"}>{muted ? <MicrophoneSlash size={18} weight="fill" aria-hidden="true" /> : <Microphone size={18} weight="fill" aria-hidden="true" />}</span>
              </button>
            )}
            {joined && (
              <button type="button" className="hdl-go hdl-more" aria-label="More options" onClick={() => void 0}>
                <span><DotsThree size={20} weight="bold" aria-hidden="true" /></span>
              </button>
            )}
            <button type="button" className="hdl-go" data-in={joined || undefined} onClick={toggle}>
              <span key={joined ? "l" : "j"}>{joined ? "Leave" : "Join huddle"}</span>
            </button>
          </div>
        </section>
      </MotionConfig>
    </div>
  );
}
