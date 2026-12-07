import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChat } from "@/chat/useChat";

/**
 * Opens the conversation with one person and goes to it. Give it whichever id
 * the screen already has: `userId`, `alumnusId` or `studentId`.
 */
export function MessageButton({ userId, alumnusId, studentId, label = "Message", variant = "outline", size = "sm", className }) {
  const navigate = useNavigate();
  const { start } = useChat();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      const target = userId != null ? { userId } : alumnusId != null ? { alumnusId } : { studentId };
      // Through the chat state, so the conversation list shows it at once.
      const summary = await start(target);
      navigate(`/messages/${summary.id}`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <Button type="button" variant={variant} size={size} className={className} disabled={busy} onClick={open}>
        <MessageSquare className="size-3.5" />
        {label}
      </Button>
      {failed && <span role="alert" className="text-[12px] text-rose">Could not open the chat.</span>}
    </span>
  );
}
