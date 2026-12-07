import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { studentSections, studentShellUser } from "@/components/student/studentNav";
import { LoadError, PageHeading, Panel } from "@/components/PagePanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLoad } from "@/hooks/useLoad";
import { useStudentCounts } from "@/hooks/useStudentCounts";
import { formatDateTime } from "@/lib/format";
import { ResumeView } from "@/components/ResumeView";
import { RESUME_ERRORS, fetchResume, fetchStructuredResume, removeStructuredResume, saveResume, uploadResumePdf } from "@/services/studentService";

const MAX_PDF_BYTES = 10 * 1024 * 1024;

const isPdf = (file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name ?? "");

/**
 * Where the student sends a resume PDF to be read. They agree first (the same authorization as the
 * transcript), then drop or choose the file; the PDF is read and the sections saved, never the PDF.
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
    <Panel title="Upload your resume" className="max-w-[760px]">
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
        <span className="text-[14px] font-medium text-ink">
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
    </Panel>
  );
}

/** The resume read from a PDF: upload when there is none, the resume with Replace and Remove when there is. */
function ReadResume() {
  const [reading, setReading] = useState(undefined); // undefined while loading, null when none
  const [loadError, setLoadError] = useState(null);
  const [replacing, setReplacing] = useState(false);
  const [removeError, setRemoveError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => fetchStructuredResume())
      .then((loaded) => !cancelled && setReading(loaded ?? null))
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err.message);
        setReading(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function remove() {
    setRemoveError(null);
    try {
      await removeStructuredResume();
      setReading(null);
      setReplacing(false);
    } catch (err) {
      setRemoveError(err.message);
    }
  }

  if (reading === undefined) return <p className="mt-5 text-[13.5px] text-muted-ink">Loading your resume…</p>;
  return (
    <div className="mt-6 flex flex-col gap-5">
      {loadError && <p role="alert" className="text-[13px] text-rose">{loadError}</p>}
      {(!reading || replacing) && (
        <ResumeUpload
          onRead={(read) => {
            setReading(read);
            setReplacing(false);
          }}
          onCancel={reading ? () => setReplacing(false) : undefined}
        />
      )}
      {reading && (
        <>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReplacing(true)}
              className="h-9 rounded-lg px-4 text-[13px] font-medium"
            >
              Replace resume
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void remove()}
              className="h-9 rounded-lg px-4 text-[13px] font-medium"
            >
              Remove
            </Button>
            {reading.updatedAt && (
              <span className="text-[12.5px] text-muted-ink-2">Last read {formatDateTime(reading.updatedAt)}</span>
            )}
          </div>
          {removeError && <p role="alert" className="text-[12.5px] text-rose">{removeError}</p>}
          <div className="max-w-[1040px]">
            <ResumeView resume={reading} />
          </div>
        </>
      )}
    </div>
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

/** Resume: the student's resume, edited in place and saved to their account. */
export function StudentResumePage() {
  const { session, logout } = useAuth();
  const { counts } = useStudentCounts();
  const [form, setForm] = useState(BLANK);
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
      <PageHeading title="Resume" lede="What your advisor sees before each session. Keep it current." />

      <ReadResume />

      {error && <LoadError className="mt-5" message={error} onRetry={reload} />}
      {!resume && !error && <p className="mt-5 text-[13.5px] text-muted-ink">Loading your resume…</p>}

      {resume && (
        <Panel
          className="mt-6 max-w-[760px]"
          title="Your resume"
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
                      {form[field.name].length}/{field.max}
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
                <span role="status" className="text-[12.5px] text-[#047857]">
                  Saved
                </span>
              )}
            </div>
          </form>
        </Panel>
      )}
    </AppShell>
  );
}
