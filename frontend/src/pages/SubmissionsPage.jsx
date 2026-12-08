import { useEffect, useRef, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { Panel } from "@/components/PagePanel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { createSubmission, deleteSubmission, fetchSubmissions, updateSubmission } from "../services/submissionService";
import SubmissionFields from "../components/SubmissionFields";
import { BLANK_FIELD_MESSAGE, hasBlankField, readSubmission } from "../lib/submissionForm";
import "../App.css";

// SubmissionFields is plain markup, so its labels, inputs and textarea take the phone's look from here.
const FIELD_STYLES = [
  "flex flex-col gap-1.5",
  "[&_label]:mt-1.5 [&_label]:text-[12.5px] [&_label]:font-semibold [&_label]:text-ink",
  "[&_input]:h-10 [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-hairline-strong [&_input]:bg-white [&_input]:px-3 [&_input]:text-[13.5px] [&_input]:text-ink",
  "[&_textarea]:min-h-[72px] [&_textarea]:w-full [&_textarea]:rounded-lg [&_textarea]:border [&_textarea]:border-hairline-strong [&_textarea]:bg-white [&_textarea]:px-3 [&_textarea]:py-2 [&_textarea]:text-[13.5px] [&_textarea]:text-ink",
].join(" ");

const NOTE =
  "All fields are required. Use sample data for this classroom demo. Students see only their own profiles and can edit them. Only advisors can delete.";

/** "Nov 12", the day a profile was submitted, for the delete dialog. */
const dayOf = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/**
 * The academic profiles (frames 18 to 20): every submitted profile with inline
 * edit and, for an advisor, Delete behind an in-app dialog; the New profile card
 * beside them. It stands alone under Students > Profiles and inside the account
 * panel, where `titled` keeps its Academic Profile heading.
 */
export default function SubmissionsPage({ titled = true }) {
  const { session } = useAuth();
  // The API enforces both of these; the UI only avoids offering what it would refuse.
  const isAdvisor = sessionRole(session) === "ADVISOR";
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [listError, setListError] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const rootRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchSubmissions()
      .then((data) => { if (active) setRecords(data); })
      .catch(() => { if (active) setLoadError("Could not load submissions. Refresh to try again."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // Escape in one of these forms stays here: in the edit form it cancels the edit, and in
  // either form it never reaches the account panel around the page, which would close and
  // drop what was typed. Window capture runs before the panel's own listener on the document.
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key !== "Escape") return;
      const form = event.target instanceof Element ? event.target.closest("form") : null;
      if (!form || !rootRef.current?.contains(form)) return;
      event.stopPropagation();
      if (form.dataset.editing) {
        setEditingId(null);
        setListError("");
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = readSubmission(form);
    setError("");
    setMessage("");
    if (hasBlankField(values)) {
      setError(BLANK_FIELD_MESSAGE);
      return;
    }
    setSaving(true);
    try {
      const record = await createSubmission(values);
      setRecords((previous) => [record, ...previous]);
      form.reset();
      setMessage("Academic profile saved.");
    } catch (err) {
      setError(err.message || "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit(event, id) {
    event.preventDefault();
    const values = readSubmission(event.currentTarget);
    setListError("");
    if (hasBlankField(values)) {
      setListError(BLANK_FIELD_MESSAGE);
      return;
    }
    setBusyId(id);
    try {
      const updated = await updateSubmission(id, values);
      setRecords((previous) => previous.map((record) => (record.id === id ? updated : record)));
      setEditingId(null);
    } catch (err) {
      setListError(err.message || "Could not save changes. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id) {
    setPendingDelete(null);
    setListError("");
    setBusyId(id);
    try {
      await deleteSubmission(id);
      setRecords((previous) => previous.filter((record) => record.id !== id));
      if (editingId === id) setEditingId(null);
    } catch (err) {
      setListError(err.message || "Could not delete. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section ref={rootRef} aria-labelledby={titled ? "collection-title" : undefined} className="@container">
      {titled && <h1 id="collection-title" className="eyebrow mb-4">Academic Profile</h1>}
      <div className="grid items-start gap-5 @3xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel
          title={isAdvisor ? "All Submitted Profiles" : "Your Submitted Profiles"}
          meta={loading ? undefined : `${records.length} on file, newest first`}
        >
          {loading && <p role="status" className="text-[13px] text-muted-ink">Loading submissions…</p>}
          {loadError && <p role="alert" className="text-[13px] text-rose">{loadError}</p>}
          {!loading && !loadError && records.length === 0 && (
            <p className="text-[13px] text-muted-ink">No profiles submitted yet.</p>
          )}
          {listError && <p role="alert" className="mb-2 text-[13px] text-rose">{listError}</p>}
          <ul className="flex flex-col divide-y divide-hairline">
            {records.map((record) => (
              <li key={record.id} className="py-3 [overflow-wrap:anywhere] first:pt-0 last:pb-0">
                {editingId === record.id ? (
                  <form
                    data-editing="true"
                    onSubmit={(event) => saveEdit(event, record.id)}
                    className="relative rounded-xl border border-ink bg-white p-4"
                  >
                    <fieldset disabled={busyId === record.id} className={FIELD_STYLES}>
                      <legend className="text-[13.5px] font-semibold text-ink">Edit profile</legend>
                      <span className="absolute top-4 right-4 text-[12px] text-muted-ink">All fields are required</span>
                      <SubmissionFields idSuffix={record.id} values={record} />
                      <div className="mt-3 flex gap-2">
                        <Button type="submit">{busyId === record.id ? "Saving…" : "Save changes"}</Button>
                        <Button type="button" variant="outline" onClick={() => { setEditingId(null); setListError(""); }}>
                          Cancel
                        </Button>
                      </div>
                    </fieldset>
                  </form>
                ) : (
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1 leading-tight">
                      <strong className="text-[13.5px] font-semibold text-ink">{record.major}: {record.careerGoal}</strong>
                      <p className="mt-0.5 text-[12.5px] text-ink-2">GPA: {record.gpa} · Completed courses: {record.completedCourses}</p>
                      <small className="mt-0.5 block text-[11.5px] text-muted-ink-2">Submitted {new Date(record.createdAt).toLocaleString()}</small>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId === record.id}
                        onClick={() => { setEditingId(record.id); setListError(""); }}
                      >
                        <Pencil aria-hidden="true" />
                        Edit
                      </Button>
                      {isAdvisor && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-rose"
                          disabled={busyId === record.id}
                          onClick={() => setPendingDelete(record)}
                        >
                          <Trash2 aria-hidden="true" />
                          {busyId === record.id ? "Deleting…" : "Delete"}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="New profile">
          <form onSubmit={submit}>
            <fieldset disabled={saving || loading} className={FIELD_STYLES}>
              <legend className="sr-only">All fields are required</legend>
              <SubmissionFields />
              <Button type="submit" size="lg" className="mt-3 w-full">{saving ? "Saving…" : "Save profile"}</Button>
            </fieldset>
          </form>
          {error && <p role="alert" className="mt-3 text-[13px] text-rose">{error}</p>}
          {message && <p role="status" className="mt-3 text-[13px] text-[#047857]">{message}</p>}
          <p className="mt-3 text-[12px] leading-relaxed text-muted-ink">{NOTE}</p>
        </Panel>
      </div>

      <Dialog open={pendingDelete !== null} onOpenChange={(open) => { if (!open) setPendingDelete(null); }}>
        <DialogContent showCloseButton={false} className="gap-3 p-6 sm:max-w-[440px]">
          <DialogTitle className="text-[20px] font-extrabold text-ink">Delete this profile?</DialogTitle>
          {pendingDelete && (
            <DialogDescription className="text-[13.5px] leading-relaxed text-muted-ink">
              The profile from {dayOf(pendingDelete.createdAt)} ({pendingDelete.major}: {pendingDelete.careerGoal}) will
              be removed for good. This cannot be undone.
            </DialogDescription>
          )}
          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPendingDelete(null)}>Keep it</Button>
            <Button type="button" className="bg-rose text-white hover:bg-rose/90" onClick={() => pendingDelete && remove(pendingDelete.id)}>
              <Trash2 aria-hidden="true" />
              Delete profile
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
