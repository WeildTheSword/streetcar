import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Shuffle } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { CharacterFigure } from "@/components/character/CharacterFigure";
import {
  CLOTHES_SWATCHES,
  PEEP_IDS,
  SKIN_SWATCHES,
  randomCharacter,
} from "@/components/character/palette";
import { ShotgunStreet } from "@/components/onboarding/ShotgunStreet";
import { rememberCharacter, useCharacter } from "@/hooks/useCharacter";
import { cn } from "@/lib/utils";
import { saveCharacter } from "@/services/characterService";

const EASE = [0.16, 1, 0.3, 1];

/* the words above the maker, by role: an advisor's from advisor frame 02 */
const COPY = {
  STUDENT: {
    eyebrow: "Before you board",
    lead: "Pick someone from the street and colour them in. This is you in Streetcar.",
  },
  ADVISOR: {
    eyebrow: "Before your first student",
    lead: "Students see this face when you message them and in their sessions.",
  },
};

/** A row of colour circles to choose one from, the first leaving the part white. */
function Swatches({ label, swatches, value, onPick }) {
  const chosen = value ? value.toLowerCase() : null;
  return (
    <fieldset>
      <legend className="eyebrow mb-2">{label}</legend>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
        {swatches.map((swatch) => {
          const selected = (swatch.hex ?? null) === chosen;
          return (
            <button
              key={swatch.name}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={swatch.name}
              onClick={() => onPick(swatch.hex)}
              className={cn(
                "flex size-9 items-center justify-center rounded-full border-2 transition-colors",
                selected ? "border-ink" : "border-transparent hover:border-hairline-strong",
              )}
            >
              <span
                className="relative size-6 overflow-hidden rounded-full border-[1.5px] border-ink"
                style={{ background: swatch.hex ?? "#fff" }}
              >
                {!swatch.hex && (
                  <span className="absolute top-1/2 left-1/2 h-[1.5px] w-9 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-ink" />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * Making your character (SCRUM-179), as the phone does it (SCRUM-150): one of
 * the street crowd's people, with a colour for their skin and their clothes.
 * A new account comes here straight after it is made, before onboarding, and
 * starts on a person and colours chosen at random. "This is me" saves it
 * (PUT /me/character) and goes on: a student to onboarding, anyone else to
 * their own side.
 */
export function CharacterPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const still = useReducedMotion();
  const saved = useCharacter();
  const copy = COPY[sessionRole(session)] ?? COPY.STUDENT;
  /* where a first visit starts, chosen once */
  const [start] = useState(() => randomCharacter());
  /* what has been picked here; until then the saved character, or the start */
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  /* it opens at the top, wherever the page before it was scrolled to */
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const shown = choice ?? saved ?? start;
  const change = (patch) => setChoice({ ...shown, ...patch });

  async function finish() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      rememberCharacter(session?.token, (await saveCharacter(shown)) ?? shown);
      /* a student boards next; anyone else goes to their own side */
      navigate(sessionRole(session) === "STUDENT" ? "/onboarding" : "/", { replace: true });
    } catch {
      setError("Your character could not be saved. Try again.");
      setBusy(false);
    }
  }

  const rise = (delay) => ({
    initial: still ? false : { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay, ease: EASE },
  });

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pastel-backdrop" aria-hidden="true" />
      <ShotgunStreet height={160} className="absolute inset-x-0 bottom-0" />
      <main className="relative mx-auto flex min-h-screen max-w-[1200px] flex-col gap-8 px-5 pt-10 pb-[180px] sm:px-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:items-center lg:gap-14 lg:pt-8 lg:pb-[120px]">
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <motion.p {...rise(0)} className="eyebrow">
            {copy.eyebrow}
          </motion.p>
          <motion.h1
            {...rise(0.08)}
            className="mt-2 text-[min(12vw,52px)] leading-[0.98] font-black tracking-[-0.035em] text-ink lg:text-[64px]"
          >
            Make your character.
          </motion.h1>
          <motion.p {...rise(0.16)} className="mt-3 max-w-[420px] text-[16px] leading-snug text-muted-ink">
            {copy.lead}
          </motion.p>
          <motion.div
            {...rise(0.24)}
            className="mt-7 flex h-[300px] w-[260px] items-end justify-center overflow-hidden rounded-[28px] border-[2.5px] border-ink bg-[#bfddf3] shadow-[0_24px_60px_rgba(15,16,17,0.12)] lg:h-[380px] lg:w-[320px]"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={shown.peepId}
                initial={still ? false : { opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                exit={still ? undefined : { opacity: 0, y: 40 }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                <CharacterFigure character={shown} size={280} className="lg:hidden" />
                <CharacterFigure character={shown} size={350} className="hidden lg:block" />
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>

        <motion.section
          {...rise(0.32)}
          aria-label="Your character"
          className="relative z-10 rounded-[24px] border-[2.5px] border-ink bg-surface px-5 py-5 shadow-[0_24px_60px_rgba(15,16,17,0.12)] sm:px-7 sm:py-6"
        >
          <fieldset>
            <legend className="eyebrow mb-2">Person</legend>
            <div role="radiogroup" aria-label="Person" className="grid grid-cols-5 gap-1.5 sm:grid-cols-7">
              {PEEP_IDS.map((id, i) => {
                const selected = id === shown.peepId;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`Person ${i + 1}`}
                    onClick={() => change({ peepId: id })}
                    className={cn(
                      "flex h-[56px] items-end justify-center overflow-hidden rounded-[12px] border-2 bg-[#f6f4ef] transition-colors",
                      selected ? "border-ink bg-[#f7c5cc]" : "border-transparent hover:border-hairline-strong",
                    )}
                  >
                    <CharacterFigure character={{ ...shown, peepId: id }} size={52} />
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-5 grid gap-4">
            <Swatches label="Skin" swatches={SKIN_SWATCHES} value={shown.skin} onPick={(skin) => change({ skin })} />
            <Swatches
              label="Clothes"
              swatches={CLOTHES_SWATCHES}
              value={shown.clothes}
              onPick={(clothes) => change({ clothes })}
            />
          </div>

          {error && (
            <p role="alert" className="mt-5 text-[13px] text-[#a3263a]">
              {error}
            </p>
          )}

          <div className="mt-5 flex gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => setChoice(randomCharacter())}
              className="flex flex-1 items-center justify-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-3 text-[15px] font-semibold text-ink transition-colors hover:bg-[#f6f4ef] disabled:opacity-60"
            >
              <Shuffle className="size-4" aria-hidden />
              Shuffle
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={finish}
              className="flex flex-[2] items-center justify-center gap-2 rounded-full border-2 border-ink bg-ink px-4 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#2a2b2d] disabled:opacity-60"
            >
              <Check className="size-4" aria-hidden />
              {busy ? "Saving" : "This is me"}
            </button>
          </div>
        </motion.section>
      </main>
    </div>
  );
}
