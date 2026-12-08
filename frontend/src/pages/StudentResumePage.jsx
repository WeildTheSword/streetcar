import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, FileText, Trash2, Upload } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { studentSections, studentShellUser } from "@/components/student/studentNav";
import { LoadError, Panel } from "@/components/PagePanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLoad } from "@/hooks/useLoad";
import { useStudentCounts } from "@/hooks/useStudentCounts";
import { formatDateTime } from "@/lib/format";
import { ResumeView } from "@/components/ResumeView";
import { fetchAccount } from "@/services/advisorService";
import { RESUME_ERRORS, fetchResume, fetchStructuredResume, removeStructuredResume, saveResume, uploadResumePdf } from "@/services/studentService";

const MAX_PDF_BYTES = 10 * 1024 * 1024;

const isPdf = (file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name ?? "");

/**
 * Where the student sends a resume PDF to be read. They agree first (the same authorization as the
 * transcript), then drop or choose the file; the PDF is read and the sections saved, never the PDF.
 * Drawn inside the Your resume PDF card.
 */
function ResumeUpload({ onRead, onCancel }) {
  const [consent, setConsent] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);

  async function send(file) {
    setError(null);
    if (!file) return;
    if (!consent) {
      setError("Please agree to send your resume to be read before uploading it.");
      return;
    }
    if (!isPdf(file)) {
      setError(RESUME_ERRORS[400]);
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setError(RESUME_ERRORS[413]);
      return;
    }
    setReading(true);
    try {
      onRead(await uploadResumePdf(file));
    } catch (err) {
      setError(err.message);
    } finally {
      setReading(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <label className="flex items-start gap-2.5 text-[13px] text-ink-2">
        <input
          type="checkbox"
          checked={consent}
          disabled={reading}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-0.5 size-4 accent-ink"
        />
        <span>
          I authorize Streetcar to read my resume under the FERPA School-Official Authorization. The PDF is sent to
          Anthropic&apos;s Claude to read it. Streetcar does not store the PDF, only the sections read from it.
        </span>
      </label>
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void send(event.dataTransfer.files?.[0]);
        }}
        className={`mt-4 flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed px-4 py-8 text-center ${
          dragging ? "border-ink bg-[#f7f7f4]" : "border-hairline-strong"
        }`}
      >
        <Upload aria-hidden="true" className="mb-1.5 size-4 text-ink-2" />
        <span className="text-[14px] font-semibold text-ink">
          {reading ? "Reading your resume. This can take up to a minute." : "Drag a resume PDF here, or choose one"}
        </span>
        <span className="text-[12px] text-muted-ink">PDF only, up to 10 MB</span>
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          aria-label="Choose a resume PDF"
          disabled={reading}
          onChange={(event) => void send(event.target.files?.[0])}
          className="sr-only"
        />
      </label>
      {error && <p role="alert" className="mt-3 text-[12.5px] text-rose">{error}</p>}
      {onCancel && (
        <Button type="button" variant="outline" onClick={onCancel} disabled={reading} className="mt-3 h-9 text-[13px]">
          Cancel
        </Button>
      )}
    </div>
  );
}

/**
 * The Your resume PDF card: the file that was read, with Replace resume and Remove, or the consent and
 * drop zone when there is none yet (or while replacing it). `reading` is undefined while loading, null when none.
 */
function ResumePdfCard({ reading, loadError, onRead, onRemoved }) {
  const [replacing, setReplacing] = useState(false);
  const [removeError, setRemoveError] = useState(null);

  async function remove() {
    setRemoveError(null);
    try {
      await removeStructuredResume();
      setReplacing(false);
      onRemoved();
    } catch (err) {
      setRemoveError(err.message);
    }
  }

  return (
    <Panel title="Your resume PDF" meta={reading?.updatedAt ? `Last read ${formatDateTime(reading.updatedAt)}` : undefined}>
      {reading === undefined && <p className="text-[13.5px] text-muted-ink">Loading your resume…</p>}
      {loadError && <p role="alert" className="mb-3 text-[13px] text-rose">{loadError}</p>}
      {reading && (
        <>
          <div className="flex items-start gap-3 rounded-xl border border-hairline px-4 py-3">
            <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-burgundy" />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-ink">{reading.fileName}</p>
              <p className="mt-0.5 text-[12.5px] text-muted-ink">
                Read by Claude. The fields below and the preview came from it. The PDF is not stored.
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReplacing(true)}
              className="h-9 rounded-lg px-3.5 text-[13px] font-medium"
            >
              <Upload className="size-3.5" />
              Replace resume
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void remove()}
              className="h-9 rounded-lg px-3.5 text-[13px] font-medium"
            >
              <Trash2 className="size-3.5" />
              Remove
            </Button>
          </div>
          {removeError && <p role="alert" className="mt-3 text-[12.5px] text-rose">{removeError}</p>}
        </>
      )}
      {reading !== undefined && (!reading || replacing) && (
        <div className={reading ? "mt-4 border-t border-hairline pt-4" : undefined}>
          <ResumeUpload
            onRead={(read) => {
              setReplacing(false);
              onRead(read);
            }}
            onCancel={reading ? () => setReplacing(false) : undefined}
          />
        </div>
      )}
    </Panel>
  );
}

/** The How your advisor and alumni see it card: the read resume, smaller, and a link to the full view. */
function ResumePreview({ reading, ownId }) {
  return (
    <Panel
      title="How your advisor and alumni see it"
      meta={
        reading && ownId != null ? (
          <Link
            to={`/resumes/${ownId}`}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-burgundy hover:underline"
          >
            <Eye aria-hidden="true" className="size-3.5" />
            Open full view
          </Link>
        ) : undefined
      }
    >
      {reading && <ResumeView resume={reading} compact />}
      {reading === null && (
        <p className="text-[13.5px] text-muted-ink">Upload a PDF to see how your advisor and alumni read it.</p>
      )}
    </Panel>
  );
}

const FIELDS = [
  { name: "headline", label: "Headline", max: 200, rows: 0, placeholder: "Finance + CS at Tulane, targeting investment banking" },
  { name: "summary", label: "Summary", max: 2000, rows: 4, placeholder: "Two or three sentences on who you are and what you want next." },
  { name: "experience", label: "Experience", max: 4000, rows: 7, placeholder: "One role per line: where, what, and what changed because of you." },
  { name: "skills", label: "Skills", max: 1000, rows: 3, placeholder: "Excel modeling, Python, SQL, valuation" },
];

const BLANK = { headline: "", summary: "", experience: "", skills: "" };

/** The editable fields of a resume, with blanks for anything missing. */
const toForm = (resume) => ({
  headline: resume?.headline ?? "",
  summary: resume?.summary ?? "",
  experience: resume?.experience ?? "",
  skills: resume?.skills ?? "",
});

const bulletText = (bullet) => `${bullet.lead ?? ""}${bullet.rest ?? ""}`.trim();

/** The sections of a reading whose title has any of `words`. */
const sectionsLike = (reading, words) =>
  (reading?.sections ?? []).filter((section) => words.some((word) => section.title.toLowerCase().includes(word)));

/**
 * What the fields can take from a resume read from a PDF: the summary, one experience line per entry
 * ("Where: Role. What was done."), and the skills as one list. The headline has no source in a PDF.
 */
function fieldsFromReading(reading) {
  const summary = sectionsLike(reading, ["summary", "profile", "objective"])
    .flatMap((section) => section.entries)
    .flatMap((entry) => [entry.heading, ...entry.bullets.map(bulletText)])
    .filter(Boolean)
    .join(" ");
  const experience = sectionsLike(reading, ["experience"])
    .flatMap((section) => section.entries)
    .map((entry) => {
      const parts = [entry.role && `${entry.role}.`, ...entry.bullets.map(bulletText)].filter(Boolean);
      return parts.length > 0 ? `${entry.heading}: ${parts.join(" ")}` : entry.heading;
    })
    .join("\n");
  const skills = sectionsLike(reading, ["skill"])
    .flatMap((section) => section.entries)
    .flatMap((entry) => [entry.heading, ...entry.bullets.map(bulletText)])
    .filter(Boolean)
    .join(", ");
  return { summary, experience, skills };
}

/** The form with each blank field filled from the PDF; anything already written stays. */
function fillBlanks(form, fromPdf) {
  const next = { ...form };
  for (const [name, value] of Object.entries(fromPdf)) {
    if (value && !next[name].trim()) next[name] = value;
  }
  return next;
}

/** Field-by-field problems, the same checks PUT /me/resume makes. */
function problemsWith(form) {
  const problems = {};
  if (!form.headline.trim()) problems.headline = "Enter a headline.";
  for (const field of FIELDS) {
    if (form[field.name].length > field.max) {
      problems[field.name] = `Keep the ${field.label.toLowerCase()} to ${field.max} characters.`;
    }
  }
  return problems;
}

/**
 * Resume, its own place: the PDF (consent, drop zone, Replace, Remove), the fields it fills, and a
 * preview of how an advisor or an alum reads it, with a link to the full view at /resumes/<own id>.
 */
export function StudentResumePage() {
  const { session, logout } = useAuth();
  const { counts } = useStudentCounts();
  const [form, setForm] = useState(BLANK);
  const [reading, setReading] = useState(undefined); // undefined while loading, null when none
  const [readingError, setReadingError] = useState(null);
  const [ownId, setOwnId] = useState(null);
  const { data: resume, error, setData: setResume, reload } = useLoad(() =>
    fetchResume().then((loaded) => {
      setForm(toForm(loaded));
      return loaded;
    }),
  );
  const [problems, setProblems] = useState({});
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => fetchStructuredResume())
      .then((loaded) => !cancelled && setReading(loaded ?? null))
      .catch((err) => {
        if (cancelled) return;
        setReadingError(err.message);
        setReading(null);
      });
    // The account id is only for the Open full view link; without it the link stays hidden.
    Promise.resolve()
      .then(() => fetchAccount())
      .then((account) => !cancelled && setOwnId(account?.id ?? null))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  function read(next) {
    setReading(next);
    setReadingError(null);
    setForm((previous) => fillBlanks(previous, fieldsFromReading(next)));
    setSaved(false);
  }

  function change(name) {
    return (event) => {
      setForm((previous) => ({ ...previous, [name]: event.target.value }));
      setSaved(false);
    };
  }

  async function save(event) {
    event.preventDefault();
    setSaved(false);
    setSaveError(null);
    const found = problemsWith(form);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      setResume(await saveResume({ ...form, headline: form.headline.trim() }));
      setSaved(true);
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      sections={studentSections("resume", counts)}
      user={studentShellUser(session)}
      onSignOut={logout}
    >
      <header className="border-b-2 border-ink pb-7">
        <h1 className="text-[64px] leading-[0.9] font-black tracking-[-0.045em] text-ink md:text-[84px]">RESUME.</h1>
        <p className="mt-3 text-[22px] leading-tight font-black tracking-[-0.03em] text-ink md:text-[28px]">
          ONE RESUME, READ FROM YOUR PDF.
        </p>
        <p className="mt-4 text-[14px] text-muted-ink">
          Upload once, fix any field, and see what your advisor and alumni read.
        </p>
      </header>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <ResumePdfCard reading={reading} loadError={readingError} onRead={read} onRemoved={() => setReading(null)} />

          {error && <LoadError message={error} onRetry={reload} />}
          {!resume && !error && <p className="text-[13.5px] text-muted-ink">Loading your resume…</p>}

          {resume && (
            <Panel
              title="Edit the fields"
              meta={resume.updatedAt ? `Last updated ${formatDateTime(resume.updatedAt)}` : "Not saved yet"}
            >
              <form onSubmit={save} className="flex flex-col gap-4" noValidate>
                {FIELDS.map((field) => {
                  const id = `resume-${field.name}`;
                  const problem = problems[field.name];
                  const shared = {
                    id,
                    value: form[field.name],
                    onChange: change(field.name),
                    placeholder: field.placeholder,
                    "aria-invalid": problem ? true : undefined,
                    "aria-describedby": problem ? `${id}-error` : undefined,
                  };
                  return (
                    <div key={field.name} className="flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between">
                        <Label htmlFor={id} className="text-[12.5px] font-medium text-ink-2">
                          {field.label}
                        </Label>
                        <span className="text-[11px] text-muted-ink-2 tnum">
                          {form[field.name].length} / {field.max}
                        </span>
                      </div>
                      {field.rows === 0 ? (
                        <Input {...shared} className="h-9 rounded-lg border-hairline-strong bg-white text-[13px]" />
                      ) : (
                        <textarea
                          {...shared}
                          rows={field.rows}
                          className="rounded-lg border border-hairline-strong bg-white px-2.5 py-2 text-[13px] text-ink focus-visible:ring-[3px] focus-visible:ring-burgundy/25 focus-visible:outline-none"
                        />
                      )}
                      {problem && (
                        <p id={`${id}-error`} role="alert" className="text-[12px] text-rose">
                          {problem}
                        </p>
                      )}
                    </div>
                  );
                })}

                {saveError && <p role="alert" className="text-[12.5px] text-rose">{saveError}</p>}
                <div className="flex items-center gap-3">
                  <Button
                    type="submit"
                    disabled={saving}
                    className="h-9 rounded-lg bg-ink px-4 text-[13px] font-medium hover:bg-ink-2"
                  >
                    {saving ? "Saving…" : "Save"}
                  </Button>
                  {saved && (
                    <span role="status" className="text-[12.5px] font-medium text-[#047857]">
                      Saved
                    </span>
                  )}
                </div>
              </form>
            </Panel>
          )}
        </div>

        <ResumePreview reading={reading} ownId={ownId} />
      </div>
    </AppShell>
  );
}
