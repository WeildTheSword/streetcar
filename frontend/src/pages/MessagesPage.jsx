import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { useChat } from "@/chat/useChat";
import { AppShell } from "@/components/AppShell";
import { ConversationList } from "@/components/chat/ConversationList";
import { Composer, MessageList } from "@/components/chat/MessageThread";
import { NewMessageDialog } from "@/components/chat/NewMessageDialog";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { PageHeading } from "@/components/PagePanel";
import { chromeFor } from "@/pages/AccountPage";
import { cn } from "@/lib/utils";

/** The open conversation: who it is with, the thread, and the box to write in. */
function Thread({ conversation, conversationId }) {
  const { threads, loadThread, setActive, send } = useChat();
  const [error, setError] = useState(null);
  const messages = threads[conversationId];

  // Opening a thread loads it and marks it read; leaving it stops marking arrivals as read.
  useEffect(() => {
    setActive(conversationId);
    loadThread(conversationId).catch(() => setError("Could not load this conversation. Please try again."));
    return () => setActive(null);
  }, [conversationId, loadThread, setActive]);

  return (
    <>
      <header className="flex items-center gap-3 border-b border-hairline px-4 py-3">
        <Link
          to="/messages"
          aria-label="Back to conversations"
          className="-ml-1 flex size-8 items-center justify-center rounded-full text-muted-ink hover:bg-sidebar-bg md:hidden"
        >
          <ChevronLeft className="size-5" />
        </Link>
        {conversation && <PersonAvatar person={conversation.other} size={38} />}
        <div className="min-w-0 leading-tight">
          <h2 className="truncate text-[15px] font-semibold text-ink">{conversation?.other.name ?? "Conversation"}</h2>
          {conversation?.other.subtitle && (
            <p className="truncate text-[12px] text-muted-ink-2">{conversation.other.subtitle}</p>
          )}
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" data-testid="thread-scroll">
        {error && <p role="alert" className="m-auto text-[13.5px] text-rose">{error}</p>}
        {!error && !messages && <p className="m-auto text-[13.5px] text-muted-ink">Loading messages…</p>}
        {!error && messages && <MessageList messages={messages} />}
      </div>
      <Composer name={conversation?.other.name ?? "them"} onSend={(body) => send(conversationId, body)} />
    </>
  );
}

/** Messages: every conversation on the left, the open thread on the right. Any signed-in role. */
export function MessagesPage() {
  const { session, logout } = useAuth();
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { conversations, start } = useChat();
  const id = conversationId != null ? Number(conversationId) : null;
  const role = sessionRole(session);

  const chrome = chromeFor(role, session, undefined);
  // Nothing in the page's own sidebar is "current" here: Messages, added by the shell, is.
  const sections = chrome.sections.map((section) => ({
    ...section,
    items: section.items.map((item) => ({ ...item, active: false })),
  }));
  const open = conversations?.find((c) => c.id === id) ?? null;

  async function pick(person) {
    const summary = await start({ userId: person.userId });
    navigate(`/messages/${summary.id}`);
  }

  return (
    <AppShell sections={sections} user={chrome.user} onSignOut={logout}>
      <PageHeading title="Messages" lede="Write to the students, alumni and advisors on Streetcar.">
        <NewMessageDialog onPick={pick} />
      </PageHeading>

      <div className="phone-card mt-6 grid h-[calc(100dvh-210px)] min-h-[420px] grid-cols-1 overflow-hidden md:grid-cols-[320px_1fr]">
        <aside
          aria-label="Conversations"
          className={cn("min-h-0 flex-col overflow-y-auto border-hairline md:flex md:border-r", id != null ? "hidden" : "flex")}
        >
          {conversations === null ? (
            <p className="px-4 py-6 text-[13.5px] text-muted-ink">Loading conversations…</p>
          ) : (
            <ConversationList conversations={conversations} activeId={id} />
          )}
        </aside>

        <section
          aria-label="Conversation"
          className={cn("min-h-0 min-w-0 flex-col bg-canvas/40 md:flex", id != null ? "flex" : "hidden")}
        >
          {id != null && !(conversations && !open) ? (
            <Thread key={id} conversation={open} conversationId={id} />
          ) : (
            <p className="m-auto px-6 text-center text-[13.5px] text-muted-ink">
              {id != null ? "That conversation was not found." : "Choose a conversation, or start a new message."}
            </p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
