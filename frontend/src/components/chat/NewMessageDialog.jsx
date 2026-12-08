import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { searchContacts } from "@/services/chatService";

/** The first message of an advisor's introduction. It shares the student's name and nothing else. */
const introText = (studentName) => `I would like to introduce ${studentName}.`;

/**
 * New message: search the people you may write to, pick one, and the thread opens.
 *
 * Given `introduceTo` (an alum), it is the advisor's Introduce a student: the
 * message is addressed to that alum, the search lists students only, and
 * picking one shows the introduction ("I would like to introduce <student>.")
 * to send with `onIntroduce(student, text)`. Pass `open` and `onOpenChange` to open
 * it from elsewhere; it then has no New message button of its own.
 */
export function NewMessageDialog({ onPick, introduceTo = null, onIntroduce, open: openProp, onOpenChange }) {
  const controlled = openProp !== undefined;
  const [openState, setOpenState] = useState(false);
  const open = controlled ? openProp : openState;
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState(null);
  const [error, setError] = useState(null);
  const [student, setStudent] = useState(null);
  const [sending, setSending] = useState(false);

  function setOpen(next) {
    if (!controlled) setOpenState(next);
    onOpenChange?.(next);
    if (!next) setStudent(null);
  }

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    // A short wait so typing does not send one request per letter.
    const timer = setTimeout(() => {
      searchContacts(query.trim())
        .then((list) => !cancelled && (setPeople(list), setError(null)))
        .catch(() => !cancelled && setError("Could not load people. Please try again."));
    }, query ? 200 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  async function pick(person) {
    if (introduceTo) {
      setStudent(person);
      return;
    }
    try {
      await onPick(person);
      setOpen(false);
    } catch {
      setError("Could not open that conversation. Please try again.");
    }
  }

  async function introduce() {
    setSending(true);
    setError(null);
    try {
      await onIntroduce(student, introText(student.name));
      setOpen(false);
    } catch {
      setError("Could not send the introduction. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const shown = introduceTo ? people?.filter((person) => person.role === "STUDENT") : people;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!controlled && (
        <DialogTrigger asChild>
          <Button size="sm">
            <Pencil className="size-3.5" />
            New message
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New message</DialogTitle>
          <DialogDescription>
            {introduceTo
              ? "Choose the student to introduce. Only their name is shared."
              : "Search by name or school, then choose who to write to."}
          </DialogDescription>
        </DialogHeader>
        {introduceTo && (
          <div className="flex items-center gap-2.5 rounded-[10px] bg-muted px-2.5 py-2">
            <PersonAvatar person={introduceTo} size={28} />
            <span className="text-[13.5px] font-semibold text-ink">To {introduceTo.name}</span>
          </div>
        )}
        {student ? (
          <div className="flex flex-col gap-3">
            <p className="rounded-[10px] border border-hairline bg-white px-3 py-2.5 text-[14px] text-ink">
              {introText(student.name)}
            </p>
            {error && <p role="alert" className="text-[13px] text-rose">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setStudent(null)}>
                Choose another student
              </Button>
              <Button type="button" size="sm" disabled={sending} onClick={introduce}>
                Send introduction
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Input
              aria-label={introduceTo ? "Search students" : "Search people"}
              placeholder={introduceTo ? "Search students" : "Search people"}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoFocus
            />
            {error && <p role="alert" className="text-[13px] text-rose">{error}</p>}
            <ul className="-mx-1 flex max-h-72 flex-col overflow-y-auto">
              {shown?.map((person) => (
                <li key={person.userId}>
                  <button
                    type="button"
                    onClick={() => pick(person)}
                    className="flex w-full items-center gap-3 rounded-[10px] px-2 py-2 text-left hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-burgundy/25 focus-visible:outline-none"
                  >
                    <PersonAvatar person={person} size={36} />
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate text-[14px] font-semibold text-ink">{person.name}</span>
                      <span className="block truncate text-[12px] text-muted-ink-2">
                        {person.subtitle || person.role.charAt(0) + person.role.slice(1).toLowerCase()}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              {shown && shown.length === 0 && (
                <li className="px-2 py-4 text-[13px] text-muted-ink">No one matches that search.</li>
              )}
            </ul>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
