import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { searchContacts } from "@/services/chatService";

/** New message: search the people you may write to, pick one, and the thread opens. */
export function NewMessageDialog({ onPick }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState(null);
  const [error, setError] = useState(null);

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
    try {
      await onPick(person);
      setOpen(false);
    } catch {
      setError("Could not open that conversation. Please try again.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Pencil className="size-3.5" />
          New message
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New message</DialogTitle>
          <DialogDescription>Search by name or school, then choose who to write to.</DialogDescription>
        </DialogHeader>
        <Input
          aria-label="Search people"
          placeholder="Search people"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoFocus
        />
        {error && <p role="alert" className="text-[13px] text-rose">{error}</p>}
        <ul className="-mx-1 flex max-h-72 flex-col overflow-y-auto">
          {people?.map((person) => (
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
          {people && people.length === 0 && (
            <li className="px-2 py-4 text-[13px] text-muted-ink">No one matches that search.</li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
