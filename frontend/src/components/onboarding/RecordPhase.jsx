import { useEffect, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FerpaDialog } from "@/components/FerpaDialog";
import { TermSection } from "@/components/onboarding/TermSection";
import { creditsLabel } from "@/lib/pastCourses";
import { termGroups } from "@/lib/termGroups";
import { cn } from "@/lib/utils";
import { readTranscript, saveCompletedCourses, TRANSCRIPT_ERRORS } from "@/services/studentService";

const MAX_BYTES = 10 * 1024 * 1024;

/* How a student gets their unofficial transcript from Tulane as a PDF, as the phone's TRANSCRIPT_STEPS.
   Deliberately neutral: no URL or menu names until the product owner supplies the real path. */
const HOW_TO = [
  "Sign in to Tulane's student records.",
  "Download your unofficial transcript as a PDF.",
  "Keep the PDF on this computer, then choose it below.",
];

const CONSENT = "I authorize Streetcar to read my unofficial transcript under the FERPA School-Official Authorization.";

const isPdf = (file) => !file.type || file.type === "application/pdf" || /\.pdf$/i.test(file.name ?? "");

const primaryClass = "h-9 rounded-lg bg-ink text-[13px] font-medium hover:bg-ink-2";

/** The small label above the step's heading on the transfer slip, as the profile step's. */
function Eyebrow({ children }) {
  return <span className="text-[12px] font-bold tracking-[0.14em] text-muted-ink uppercase">{children}</span>;
}

function ErrorText({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-3 text-[12.5px] font-medium text-rose">
      {children}
    </p>
  );
}

/**
 * The onboarding's record step, as the phone's RecordPhase: the student agrees first, uploads
 * their unofficial transcript as a PDF (POST /me/transcript), checks the courses read from it by
 * term, and saves them (PUT /me/completed-courses). `onSaved(saved, terms)` moves on with the list
 * the server kept and the reading's per-term notes and totals. The PDF itself is never stored.
 */
export function RecordPhase({ onSaved, onStage }) {
  const [step, setStep] = useState("choose"); // choose, reading, review, saving
  const [consent, setConsent] = useState(false);
  /* where the student is, for the walk through beside the step: consent, choose, reading or review */
  const stage = step === "choose" ? (consent ? "choose" : "consent") : step === "reading" ? "reading" : "review";
  useEffect(() => {
    onStage?.(stage);
  }, [stage, onStage]);
  const [courses, setCourses] = useState([]);
  const [terms, setTerms] = useState([]);
  const [error, setError] = useState(null);

  async function read(file) {
    setError(null);
    if (!isPdf(file)) {
      setError(TRANSCRIPT_ERRORS[400]);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(TRANSCRIPT_ERRORS[413]);
      return;
    }
    setStep("reading");
    try {
      const result = await readTranscript(file);
      setCourses(result.courses ?? []);
      setTerms(result.terms ?? []);
      setStep("review");
    } catch (caught) {
      setError(caught.message);
      setStep("choose");
    }
  }

  async function save() {
    setError(null);
    setStep("saving");
    try {
      onSaved(await saveCompletedCourses(courses), terms);
    } catch (caught) {
      setError(caught.message);
      setStep("review");
    }
  }

  const remove = (course) => setCourses((list) => list.filter((c) => c !== course));

  if (step === "review" || step === "saving") {
    const saving = step === "saving";
    return (
      <div className="w-full">
        <Eyebrow>Step two</Eyebrow>
        <h1 className="mt-2 text-[30px] leading-none font-black tracking-[-0.035em] text-ink sm:text-[38px]">Check your courses</h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-ink">
          {courses.length === 0
            ? "Nothing is left to save. Upload a different PDF to start again."
            : "This is what was read from your transcript. Remove anything that is not right, then save."}
        </p>

        <div className="mt-5">
          {termGroups(courses, terms).map((group) => (
            <TermSection key={group.term} group={group}>
              <ul>
                {group.courses.map((course, index) => (
                  <li
                    key={`${course.code}-${index}`}
                    className="flex items-center gap-3 border-t border-hairline py-2 first:border-t-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-ink">
                        {course.code} · {course.title}
                      </div>
                      <div className="mt-0.5 text-[12px] text-muted-ink-2">
                        {[
                          course.grade,
                          creditsLabel(course.credits),
                          course.status === "IN_PROGRESS" ? "In progress" : null,
                          course.status === "TRANSFER" ? "Transfer" : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${course.code}`}
                      onClick={() => remove(course)}
                      disabled={saving}
                      className="rounded-md px-2 py-1 text-[12.5px] font-semibold text-rose outline-none hover:bg-rose/10 focus-visible:ring-[3px] focus-visible:ring-burgundy/20 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </TermSection>
          ))}
        </div>

        <ErrorText>{error}</ErrorText>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-hairline pt-5">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setError(null);
              setStep("choose");
            }}
            disabled={saving}
            className="h-9 rounded-lg text-[13px] font-medium"
          >
            Upload a different PDF
          </Button>
          <Button type="button" onClick={() => void save()} disabled={saving || courses.length === 0} className={primaryClass}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            {courses.length === 1 ? "Save 1 course" : `Save ${courses.length} courses`}
          </Button>
        </div>
      </div>
    );
  }

  const reading = step === "reading";
  return (
    <div className="w-full">
      <Eyebrow>Step two</Eyebrow>
      <h1 className="mt-2 text-[30px] leading-none font-black tracking-[-0.035em] text-ink sm:text-[38px]">Show us your ticket.</h1>
      <p className="mt-3 text-[14.5px] leading-relaxed text-muted-ink">
        Your ticket is your unofficial transcript, as a PDF. Streetcar reads the courses on it, and you
        check every one before anything is saved.
      </p>

      <ol data-tour="upload" className="mt-5 flex flex-col gap-3">
        {HOW_TO.map((text, index) => (
          <li key={text} className="flex items-start gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-[12px] font-bold text-white">
              {index + 1}
            </span>
            <span className="pt-0.5 text-[13.5px] text-ink-2">{text}</span>
          </li>
        ))}
      </ol>

      <div
        data-tour="consent"
        className="mt-5 flex items-start gap-3 rounded-[10px] border border-hairline bg-[#fafafa] p-4"
      >
        <input
          id="transcript-consent"
          type="checkbox"
          checked={consent}
          disabled={reading}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-0.5 size-4 shrink-0 accent-ink"
        />
        <div className="flex-1 text-[12.5px] leading-relaxed">
          <label htmlFor="transcript-consent" className="font-semibold text-ink">
            {CONSENT}
          </label>
          <p className="mt-1 text-muted-ink">
            Your PDF is sent to Anthropic&apos;s Claude to read the courses on it. Streetcar does
            not store the PDF, and only the courses you confirm are saved. Every view is
            attributable.
          </p>
          <div className="mt-2">
            <FerpaDialog />
          </div>
        </div>
      </div>

      <ErrorText>{error}</ErrorText>

      <div className="mt-6 flex items-center justify-end border-t border-hairline pt-5">
        {reading ? (
          <div role="status" className="flex items-center gap-2 text-[12.5px] text-muted-ink">
            <Loader2 className="size-4 animate-spin" />
            Reading your transcript. This can take up to a minute.
          </div>
        ) : (
          <>
            {/* A real file input, kept for keyboard and screen readers, drawn as the label beside it. */}
            <input
              id="transcript-pdf"
              type="file"
              accept="application/pdf,.pdf"
              disabled={!consent}
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Cleared, so choosing the same file again after an error still reads it.
                event.target.value = "";
                if (file) void read(file);
              }}
              className="peer sr-only"
            />
            <label
              htmlFor="transcript-pdf"
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-ink px-3.5 text-[13px] font-medium text-white transition hover:bg-ink-2",
                "peer-focus-visible:ring-[3px] peer-focus-visible:ring-burgundy/30",
                "peer-disabled:cursor-not-allowed peer-disabled:opacity-50 peer-disabled:hover:bg-ink",
              )}
            >
              <FileUp className="size-4" />
              {error ? "Try again" : "Choose your transcript PDF"}
            </label>
          </>
        )}
      </div>
    </div>
  );
}
