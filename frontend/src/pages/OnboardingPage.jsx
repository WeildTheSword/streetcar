import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Database,
  Loader2,
  ShieldCheck,
  UserCheck,
  Waypoints,
} from "lucide-react";
import fingerprint from "@/assets/fingerprint.png";
import { useAuth } from "@/auth/useAuth";
import { Button } from "@/components/ui/button";
import { DemoGuide } from "@/components/DemoGuide";
import { BoardingFrame } from "@/components/onboarding/BoardingFrame";
import { RecordPhase } from "@/components/onboarding/RecordPhase";
import { TermSection } from "@/components/onboarding/TermSection";
import { PROFILE_STEPS, RECORD_STEPS, SCAN_STEPS, TRANSCRIPT_STEPS } from "@/data/guideSteps";
import { fetchStudent } from "@/services/api";
import { fetchGoal, fetchOnboarding, saveOnboarding } from "@/services/studentService";
import { STAGE_MS, useTranscriptReveal } from "@/hooks/useTranscriptReveal";
import { creditsLabel, earnedCredits } from "@/lib/pastCourses";
import { inTermOrder, termGpa, termGroups } from "@/lib/termGroups";
import { cn } from "@/lib/utils";

/** The first scan stage's detail: the saved record's earned credits, and its GPA when anything is graded. */
function recordDetail(record) {
  const gpa = termGpa(record);
  return [creditsLabel(earnedCredits(record)), gpa != null ? `GPA ${gpa.toFixed(2)}` : null]
    .filter(Boolean)
    .join(" · ");
}

/** The scan's stages after the first, which reads the student's saved transcript. */
const LATER_STAGES = [
  { label: "Matching cohort outcomes", detail: "Freeman '24 · 73% placed" },
  { label: "Scanning alumni graph", detail: "1,204 alumni · 38 in IB" },
  { label: "Assembling career fingerprint", detail: "5 signals weighted" },
];

const CAREER_GOALS = [
  "Investment Banking",
  "Private Equity",
  "Management Consulting",
  "Product Management",
  "Software Engineering",
  "Still exploring",
];

const MAJORS = [
  "Finance + Computer Science",
  "Finance",
  "Computer Science",
  "Business Analytics",
  "Economics",
];

const GRAD_TERMS = ["May 2027", "December 2026", "May 2028"];

/** The options, with a saved answer that is not one of them (typed in on the phone) first. */
const withSaved = (options, value) => (value && !options.includes(value) ? [value, ...options] : options);

/** The first `count` rows of `groups` (whole terms in order): each term that has a row shown, with its rows. */
function visibleGroups(groups, count) {
  const out = [];
  let left = count;
  for (const group of groups) {
    if (left <= 0) break;
    out.push({ group, rows: group.courses.slice(0, left) });
    left -= group.courses.length;
  }
  return out;
}

const EMPTY = [];

/* The walk through beside each step (SCRUM-179): what to do, in order. */
const PROFILE_WALK = [
  "Choose your major and when you graduate.",
  "Pick where you want to end up.",
  "Add anything Streetcar should weigh, if you like.",
  "Press Next to bring your ticket: your unofficial transcript.",
];
const RECORD_WALK = [
  "Sign in to Tulane's student records.",
  "Download your unofficial transcript as a PDF.",
  "Tick the box so Streetcar may read it.",
  "Choose the PDF on your ticket.",
  "Check each course, then save.",
];
/* where the record step's walk stands at each of RecordPhase's stages */
const RECORD_AT = { consent: 2, choose: 3, reading: 3, review: 4 };
/* how long the walk dwells on each of the first two lines, which happen away from Streetcar */
const WALK_MS = 2600;

/* the profile walk's line for the field `event` landed on (its data-walk), if any */
const walkOf = (event) => event.target.closest?.("[data-walk]")?.dataset.walk;

/**
 * Saves the profile form's answers to the account (PUT /me/onboarding) without holding up
 * the transcript step. One that does not get through is tried once more, then let go quietly.
 * Resolves to whether the answers were saved.
 */
function saveAnswers(answers) {
  return saveOnboarding(answers)
    .catch(() => saveOnboarding(answers))
    .then(
      () => true,
      () => false,
    );
}

/** What Streetcar does with the record once it is loaded. */
const PROMISES = [
  {
    icon: Waypoints,
    title: "Tracked live",
    body: "Every course you add or finish updates your fingerprint automatically. You never re-enter anything.",
  },
  {
    icon: UserCheck,
    title: "Shared with your advisor",
    body: "Bill Hudlow sees an assembled pre-brief before each session, so you spend the meeting deciding rather than catching him up.",
  },
  {
    icon: Database,
    title: "Matched against outcomes",
    body: "Your record is compared with 1,204 Tulane alumni records and Freeman placement data for your cohort.",
  },
  {
    icon: ShieldCheck,
    title: "So you always know where you stand",
    body: "Which courses move you toward the work you want, and what to do next to get there.",
  },
];

function Field({ label, required, hint, className, children }) {
  return (
    <div className={cn("flex flex-col", className)}>
      <label className="text-[13px] font-medium text-ink-2">
        {label}
        {required && <span className="ml-1 font-semibold text-[#2563eb]">*</span>}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint && <p className="mt-1.5 text-[12px] leading-[1.4] text-muted-ink">{hint}</p>}
    </div>
  );
}

const controlClass =
  "w-full rounded-lg border border-hairline-strong bg-white px-3 py-2.5 text-[14px] text-ink " +
  "outline-none transition focus:border-burgundy focus:ring-[3px] focus:ring-burgundy/20";

export function OnboardingPage() {
  const { session, finishOnboarding } = useAuth();
  const navigate = useNavigate();

  const [phase, setPhase] = useState("profile");
  /* the walk through: the profile line the student is on, and the record step's stage and first lines */
  const [profileAt, setProfileAt] = useState(0);
  const [recordStage, setRecordStage] = useState("consent");
  const [recordIntro, setRecordIntro] = useState(0);
  const [student, setStudent] = useState(null);
  // The courses saved from the transcript, in term order: what the transcript step streams in.
  const [record, setRecord] = useState(EMPTY);
  // The reading's per-term notes and printed totals, for the transcript step (not saved).
  const [terms, setTerms] = useState(EMPTY);
  // What the student answered last time (GET /me/onboarding), and what they have changed here.
  // A field they have not touched shows the saved answer, so one arriving late never overwrites a change.
  const [saved, setSaved] = useState(null);
  const [edits, setEdits] = useState({});
  const edit = (field) => (event) => setEdits((before) => ({ ...before, [field]: event.target.value }));
  const major = edits.major ?? saved?.major ?? MAJORS[0];
  const gradTerm = edits.expectedGraduation ?? saved?.expectedGraduation ?? GRAD_TERMS[0];
  const goal = edits.careerGoal ?? saved?.careerGoal ?? CAREER_GOALS[0];
  const focus = edits.focus ?? saved?.focus ?? "";
  const [pending, setPending] = useState(false);
  // The career goal is the goal on My Path (SCRUM-173): once the answers are saved, the goal's
  // role is read back from GET /me/goal, and the scan names it.
  const [goalRole, setGoalRole] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchStudent(session.profileId)
      .then((data) => !cancelled && setStudent(data))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session.profileId]);

  useEffect(() => {
    let cancelled = false;
    fetchOnboarding()
      .then((answers) => !cancelled && setSaved(answers))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const stages = useMemo(
    () => [{ label: "Reading your transcript", detail: recordDetail(record) }, ...LATER_STAGES],
    [record],
  );

  /* the record step's walk dwells on its first two lines, done away from Streetcar, before the tick box */
  useEffect(() => {
    if (phase !== "record") return undefined;
    const timers = [1, 2].map((line) => setTimeout(() => setRecordIntro(line), WALK_MS * line));
    return () => timers.forEach(clearTimeout);
  }, [phase]);

  const { shown, credits, transcriptDone, stage, scanComplete } = useTranscriptReveal({
    transcript: record,
    streaming: phase === "transcript",
    scanning: phase === "scan",
    stageCount: stages.length,
  });

  async function handleContinue() {
    setPending(true);
    await finishOnboarding();
    navigate("/student", { replace: true });
  }

  /* ---------------- Phase 1: profile form ---------------- */
  if (phase === "profile") {
    return (
      <>
      <BoardingFrame step={0} steps={PROFILE_WALK} at={profileAt}>
        <div onFocusCapture={(event) => walkOf(event) && setProfileAt(Number(walkOf(event)))}>
          <span className="text-[12px] font-bold tracking-[0.14em] text-muted-ink uppercase">Step one</span>

          <div data-tour="profile">
            <h1 className="mt-2 text-[30px] leading-none font-black tracking-[-0.035em] text-ink sm:text-[38px]">
              Load your student profile
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-ink">
              Streetcar will read your unofficial transcript and assemble your career
              fingerprint: your match scores, the courses that actually move you toward your
              goal, and the alumni already doing that work.
            </p>
          </div>

          <form
            className="mt-6 grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,10.5rem)]"
            onSubmit={(event) => {
              event.preventDefault();
              saveAnswers({
                major,
                expectedGraduation: gradTerm,
                careerGoal: goal,
                focus: focus.trim() || null,
              })
                .then((saved) => (saved ? fetchGoal() : null))
                .then((read) => read?.targetRole && setGoalRole(read.targetRole))
                .catch(() => {});
              setPhase("record");
            }}
          >
            {/* the major gets the room: its longest name must never be cut off */}
            <Field label="Major / program" className="col-span-2 sm:col-span-1">
              <select
                value={major}
                data-walk="0"
                onChange={edit("major")}
                className={controlClass}
              >
                {withSaved(MAJORS, major).map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </Field>

            <Field label="Expected graduation" className="col-span-2 sm:col-span-1">
              <select
                value={gradTerm}
                data-walk="0"
                onChange={edit("expectedGraduation")}
                className={controlClass}
              >
                {withSaved(GRAD_TERMS, gradTerm).map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </Field>

            <div className="col-span-2" data-tour="goal">
              <Field
                label="Where do you want to end up?"
                hint="Streetcar weights your course and alumni matches toward this goal. You can change it any time."
              >
                <select
                  value={goal}
                  data-walk="1"
                  onChange={edit("careerGoal")}
                  className={controlClass}
                >
                  {withSaved(CAREER_GOALS, goal).map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="col-span-2">
              <Field
                label={
                  <>
                    Anything Streetcar should weigh{" "}
                    <span className="font-normal text-muted-ink-2">(optional)</span>
                  </>
                }
              >
                <input
                  type="text"
                  value={focus}
                  data-walk="2"
                  onChange={edit("focus")}
                  placeholder="e.g. NYC only, and I need to understand the cost of living math"
                  className={controlClass}
                />
              </Field>
            </div>

            <div className="col-span-2 flex items-center justify-between gap-4 border-t border-hairline pt-5">
              <span className="flex items-center gap-1.5 text-[12px] text-muted-ink">
                <ShieldCheck className="size-4 text-mint" />
                Nothing is read until you agree on the next step.
              </span>
              <Button
                type="submit"
                data-walk="3"
                className="h-9 rounded-lg bg-ink text-[13px] font-medium hover:bg-ink-2"
              >
                Next: upload your transcript
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </form>
        </div>
      </BoardingFrame>
      <DemoGuide key="profile" steps={PROFILE_STEPS} intro />
      </>
    );
  }

  /* ---------------- Phase 2: the unofficial transcript, uploaded, checked and saved ---------------- */
  if (phase === "record") {
    return (
      <>
      <BoardingFrame
        step={1}
        steps={RECORD_WALK}
        at={recordStage === "consent" ? Math.min(recordIntro, RECORD_AT.consent) : RECORD_AT[recordStage]}
      >
        <RecordPhase
          onStage={setRecordStage}
          onSaved={(saved, printed) => {
            // In term order, so each term's rows stream in together under its heading.
            setRecord(inTermOrder(saved));
            setTerms(printed ?? EMPTY);
            setPhase("transcript");
          }}
        />
      </BoardingFrame>
      <DemoGuide key="record" steps={RECORD_STEPS} />
      </>
    );
  }

  /* ---------------- Phase 3: the saved transcript + what happens next ---------------- */
  if (phase === "transcript") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-6 py-12">
        <div className="grid w-full max-w-[1080px] gap-6 md:grid-cols-[1.15fr_1fr]">
          {/* Transcript streaming in */}
          <div data-tour="transcript" className="rounded-[10px] border border-hairline bg-surface p-6">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <div className="text-[10.5px] font-medium tracking-[0.1em] text-muted-ink-2 uppercase">
                  Your unofficial transcript
                </div>
                <h2 className="mt-1.5 text-[18px] font-semibold tracking-[-0.015em] text-ink">
                  {student?.name ?? session.displayName}
                </h2>
              </div>
              <div className="text-right">
                <div className="text-[19px] font-semibold text-ink tnum">
                  {credits.toFixed(0)}
                </div>
                <div className="text-[11px] text-muted-ink-2">credits read</div>
              </div>
            </div>

            <div className="mt-4">
              {visibleGroups(termGroups(record, terms), shown.length).map(({ group, rows }) => (
                <TermSection key={group.term} group={group} complete={rows.length === group.courses.length}>
                  <ul>
                    {rows.map((entry, index) => (
                      <li
                        key={`${entry.code}-${index}`}
                        className="animate-in fade-in slide-in-from-bottom-1 flex items-center gap-3 border-t border-hairline py-1.5 duration-300 first:border-t-0"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[12.5px] font-medium text-ink">{entry.code}</div>
                          <div className="text-[11.5px] text-muted-ink">{entry.title}</div>
                        </div>
                        <span className="text-[12px] whitespace-nowrap text-muted-ink tnum">
                          {entry.credits} cr
                        </span>
                        <span className="w-7 text-right text-[12.5px] font-semibold text-ink tnum">
                          {entry.grade || (entry.status === "IN_PROGRESS" ? "IP" : "")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </TermSection>
              ))}

              {!transcriptDone && (
                <div className="flex items-center gap-2 py-3 text-[12px] text-muted-ink">
                  <Loader2 className="size-3.5 animate-spin" />
                  Reading your record…
                </div>
              )}
            </div>
          </div>

          {/* What happens once you sign in with the fingerprint */}
          <div data-tour="promises" className="rounded-[10px] border border-hairline bg-surface p-6">
            <div className="text-[10.5px] font-medium tracking-[0.1em] text-muted-ink-2 uppercase">
              What happens next
            </div>
            <h2 className="mt-1.5 text-[18px] leading-snug font-semibold tracking-[-0.015em] text-ink">
              Once your fingerprint is live, this stays current on its own.
            </h2>

            <ul className="mt-5 flex flex-col gap-4">
              {PROMISES.map((item) => (
                <li key={item.title} className="flex gap-3">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-hairline bg-canvas">
                    <item.icon className="size-3.5 text-burgundy" strokeWidth={1.8} />
                  </span>
                  <div>
                    <h3 className="text-[13px] font-semibold text-ink">{item.title}</h3>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-muted-ink">
                      {item.body}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-6 border-t border-hairline pt-5">
              <Button
                onClick={() => setPhase("scan")}
                disabled={!transcriptDone}
                className="h-9 w-full rounded-lg bg-ink text-[13px] font-medium hover:bg-ink-2"
              >
                {transcriptDone ? (
                  <>
                    Build my fingerprint
                    <ArrowRight className="size-4" />
                  </>
                ) : (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Reading your record
                  </>
                )}
              </Button>
              <p className="mt-3 text-[11.5px] text-muted-ink-2">
                You control what is shared. Revoke access any time in Settings.
              </p>
            </div>
          </div>
        </div>
        <DemoGuide key="transcript" steps={TRANSCRIPT_STEPS} />
      </div>
    );
  }

  /* ---------------- Phase 4 & 5: fingerprint scan and reveal ---------------- */
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink px-6 py-12">
      <div className="w-full max-w-[860px]">
        <div className="text-[15px] font-semibold tracking-[-0.01em] text-white">
          Streetcar
        </div>

        <div className="mt-10 grid items-center gap-12 md:grid-cols-[300px_1fr]">
          <div data-tour="fingerprint" className="relative mx-auto size-[300px]">
            <img
              src={fingerprint}
              alt="Career fingerprint"
              className={cn(
                "size-full rounded-full object-cover transition-all duration-[1200ms]",
                scanComplete ? "opacity-100 saturate-100" : "opacity-70 saturate-50",
              )}
              style={{ transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)" }}
            />
            {!scanComplete && (
              <div
                className="absolute inset-x-0 h-px bg-brass shadow-[0_0_18px_4px_rgba(184,147,90,0.55)]"
                style={{
                  top: `${(stage / stages.length) * 100}%`,
                  transition: `top ${STAGE_MS}ms cubic-bezier(0.16, 1, 0.3, 1)`,
                }}
              />
            )}
          </div>

          <div>
            <div className="text-[11px] font-medium tracking-[0.14em] text-brass uppercase">
              {scanComplete ? "Fingerprint complete" : "Building your fingerprint"}
            </div>
            <h1 className="mt-3.5 text-[34px] leading-[1.12] font-semibold tracking-[-0.02em] text-white">
              {scanComplete ? (
                <>
                  {session?.displayName?.split(" ")[0] ?? "Morgan"}, your strongest path
                  <br />
                  is <span className="text-brass">{goalRole ?? student?.targetRole ?? "Investment Banker"}</span>.
                </>
              ) : (
                <>
                  Hold still, {session?.displayName?.split(" ")[0] ?? "there"}.
                  <br />
                  This takes a moment.
                </>
              )}
            </h1>

            <ul className="mt-8 flex flex-col gap-3">
              {stages.map((item, index) => {
                const done = index < stage;
                const active = index === stage;
                return (
                  <li
                    key={item.label}
                    className={cn(
                      "flex items-center gap-3 text-[13.5px] transition-opacity duration-500",
                      done || active ? "opacity-100" : "opacity-30",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full border",
                        done ? "border-mint bg-mint text-ink" : "border-white/25 text-white/40",
                      )}
                    >
                      {done ? (
                        <Check className="size-3" strokeWidth={3} />
                      ) : active ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : null}
                    </span>
                    <span className="text-white/85">{item.label}</span>
                    <span className="ml-auto text-[12px] text-white/35 tnum">
                      {done || active ? item.detail : ""}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-9 h-9">
              {scanComplete && (
                <Button
                  onClick={handleContinue}
                  disabled={pending}
                  className="h-9 rounded-lg bg-white text-[13.5px] font-medium text-ink hover:bg-white/90"
                >
                  {pending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Opening your path
                    </>
                  ) : (
                    <>
                      Continue to my path
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-12 text-[11.5px] text-white/30">
          Streetcar reads only what you opted in to share under the FERPA School-Official
          Authorization. Every view is attributable.
        </p>
      </div>
      <DemoGuide key="scan" steps={SCAN_STEPS} tone="dark" />
    </div>
  );
}
