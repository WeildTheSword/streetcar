import { useCallback, useEffect, useState } from "react";
import { Mic, Plus, Square, X } from "lucide-react";
import { SectionCard } from "@/components/student/SectionCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_RECORDING_SECONDS, clock, useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { toWav16kMono } from "@/lib/wav";
import { cn } from "@/lib/utils";
import { fetchVoiceAvailability, proposeConcernsFromVoice, saveConcerns } from "@/services/studentService";

const MAX_CONCERNS = 6;
const MAX_TITLE = 60;
const MAX_DETAIL = 300;

const EMPTY_ROW = { title: "", detail: "" };
const PILL =
  "flex items-center gap-1.5 rounded-full border-[1.2px] border-[#e6e6ef] bg-surface px-4 py-[9px] text-[14px] font-semibold text-ink transition-colors hover:bg-canvas disabled:opacity-50";

/** The student's concerns as plain paragraphs, the title bold, as the phone's card shows them. */
function ConcernList({ concerns }) {
  if (concerns.length === 0) {
    return <p className="mt-1 text-[13.5px] text-muted-ink">Nothing yet. Talk it through or type it out.</p>;
  }
  return (
    <div className="mt-1 flex flex-col gap-2">
      {concerns.map((concern, i) => (
        <p key={`${i}-${concern.title}`} className="text-[13.5px] leading-normal text-ink-2">
          <b className="font-semibold text-ink">{concern.title}.</b> {concern.detail}
        </p>
      ))}
    </div>
  );
}

/** One concern being edited: its title, its detail and a way to remove it. */
function ConcernRow({ index, row, onChange, onRemove }) {
  const n = index + 1;
  return (
    <div className="flex flex-col gap-1.5 rounded-[14px] border-[1.2px] border-[#e6e6ef] bg-surface p-3">
      <div className="flex items-center gap-2">
        <Input
          aria-label={`Concern ${n} title`}
          placeholder="A few words"
          value={row.title}
          maxLength={MAX_TITLE}
          onChange={(event) => onChange({ ...row, title: event.target.value })}
        />
        <button
          type="button"
          aria-label={`Remove concern ${n}`}
          onClick={onRemove}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-ink-2 hover:bg-canvas hover:text-ink"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <textarea
        aria-label={`Concern ${n} detail`}
        placeholder="What is on your mind about it"
        value={row.detail}
        maxLength={MAX_DETAIL}
        rows={2}
        onChange={(event) => onChange({ ...row, detail: event.target.value })}
        className="w-full resize-y rounded-[10px] border border-input bg-surface px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
    </div>
  );
}

/**
 * What's on the student's mind before advising (SCRUM-201). They see what they saved, can edit it (up to six),
 * and, when the server has a transcription service, talk it through: the recording is made into a 16 kHz WAV
 * here, sent to be transcribed and summed up, and the proposed concerns land in the editor to change and save.
 */
export function ConcernsCard({ concerns = [] }) {
  const [saved, setSaved] = useState(concerns);
  const [draft, setDraft] = useState(null);
  const [heard, setHeard] = useState(false);
  const [voice, setVoice] = useState(false);
  const [working, setWorking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.resolve(fetchVoiceAvailability())
      .then((answer) => !cancelled && setVoice(Boolean(answer?.available)))
      .catch(() => !cancelled && setVoice(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const onRecorded = useCallback(async (recording) => {
    setWorking(true);
    setError("");
    try {
      const wav = await toWav16kMono(recording);
      const proposal = await proposeConcernsFromVoice(wav);
      setDraft((proposal?.concerns ?? []).slice(0, MAX_CONCERNS).map(({ title, detail }) => ({ title, detail })));
      setHeard(true);
    } catch (failure) {
      setError(failure?.message || "Something went wrong. Please try again.");
    } finally {
      setWorking(false);
    }
  }, []);

  const recorder = useVoiceRecorder(onRecorded);

  const edit = () => {
    setError("");
    setHeard(false);
    setDraft(saved.length > 0 ? saved.map(({ title, detail }) => ({ title, detail })) : [EMPTY_ROW]);
  };

  const cancel = () => {
    setDraft(null);
    setHeard(false);
    setError("");
  };

  const save = async (event) => {
    event.preventDefault();
    const rows = draft
      .map((row) => ({ title: row.title.trim(), detail: row.detail.trim() }))
      .filter((row) => row.title || row.detail);
    if (rows.some((row) => !row.title || !row.detail)) {
      setError("Each concern needs a title and a detail.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const stored = await saveConcerns(rows);
      setSaved(Array.isArray(stored) ? stored : rows);
      setDraft(null);
      setHeard(false);
    } catch (failure) {
      setError(failure?.message || "Unable to save your concerns. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const busy = working || recorder.recording;

  return (
    <SectionCard eyebrow="What's on your mind">
      {draft === null ? (
        <ConcernList concerns={saved} />
      ) : (
        <form onSubmit={save} aria-label="Edit your concerns" className="mt-1 flex flex-col gap-2.5">
          {heard && (
            <p className="text-[12.5px] text-muted-ink">Here is what we heard. Change anything, then save.</p>
          )}
          {draft.map((row, i) => (
            <ConcernRow
              key={i}
              index={i}
              row={row}
              onChange={(next) => setDraft((rows) => rows.map((r, k) => (k === i ? next : r)))}
              onRemove={() => setDraft((rows) => rows.filter((_, k) => k !== i))}
            />
          ))}
          <button
            type="button"
            onClick={() => setDraft((rows) => [...rows, EMPTY_ROW])}
            disabled={draft.length >= MAX_CONCERNS}
            className={cn(PILL, "self-start")}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {draft.length >= MAX_CONCERNS ? `${MAX_CONCERNS} is the most` : "Add a concern"}
          </button>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={cancel} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || busy}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        {draft === null && (
          <button type="button" onClick={edit} disabled={busy} className={PILL}>
            {saved.length > 0 ? "Edit" : "Type it out"}
          </button>
        )}
        {voice && !recorder.recording && (
          <button type="button" onClick={recorder.start} disabled={working || saving} className={PILL}>
            <Mic className="size-3.5" aria-hidden="true" />
            Talk it through
          </button>
        )}
        {recorder.recording && (
          <>
            <span role="timer" className="flex items-center gap-2 text-[13.5px] font-semibold text-ink tnum">
              <span className="size-2 animate-pulse rounded-full bg-rose" aria-hidden="true" />
              Recording {clock(recorder.seconds)} of {clock(MAX_RECORDING_SECONDS)}
            </span>
            <button type="button" onClick={recorder.stop} className={PILL}>
              <Square className="size-3 fill-current" aria-hidden="true" />
              Stop
            </button>
          </>
        )}
      </div>

      {working && (
        <p role="status" className="mt-2 text-[13px] text-muted-ink">
          Listening back and summarizing…
        </p>
      )}
      {voice && (
        <p className="mt-2 text-[11.5px] text-muted-ink-2">
          Your recording is sent to a transcription service to be written out and summarized. It is not kept.
        </p>
      )}
      {(error || recorder.error) && (
        <p role="alert" className="mt-2 text-[13px] text-rose">
          {error || recorder.error}
        </p>
      )}
    </SectionCard>
  );
}
