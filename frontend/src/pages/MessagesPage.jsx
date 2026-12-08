import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { useChat } from "@/chat/useChat";
import { AppShell } from "@/components/AppShell";
import { AdvisorCard } from "@/components/chat/AdvisorCard";
import { AlumniCenter } from "@/components/chat/AlumniCenter";
import { ConversationList } from "@/components/chat/ConversationList";
import { Composer, MessageList, ThreadHeader } from "@/components/chat/MessageThread";
import { NewMessageDialog } from "@/components/chat/NewMessageDialog";
import { useLoad } from "@/hooks/useLoad";
import { firstNameOf, nextMeeting } from "@/lib/advisingMeeting";
import { cn } from "@/lib/utils";
import { chromeFor } from "@/pages/AccountPage";
import { fetchMyAppointments } from "@/services/studentService";

/** Which conversations each filter keeps, by the other person's role. */
const ROLE_OF = { alumni: "ALUMNI", advisors: "ADVISOR", students: "STUDENT" };
const WORDS = ["NO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN"];
const word = (n) => WORDS[n] ?? String(n);
const sentenceWord = (n) => (WORDS[n] ? WORDS[n].charAt(0) + WORDS[n].slice(1).toLowerCase() : String(n));
const firstName = (person) => (person?.name ?? "").trim().split(/\s+/)[0];

/** "MORNING", "AFTERNOON" or "EVENING", by the viewer's clock. */
function partOfDay(now = new Date()) {
  const hour = now.getHours();
  if (hour < 12) return "MORNING";
  if (hour < 17) return "AFTERNOON";
  return "EVENING";
}

/** The alum's line under the greeting: how many people are waiting on a reply. */
function waitingLine(conversations) {
  const waiting = (conversations ?? []).filter((c) => c.unreadCount > 0);
  if (waiting.length === 0) return "YOUR CONVERSATIONS, NEWEST FIRST.";
  const students = waiting.every((c) => c.other?.role === "STUDENT");
  const one = waiting.length === 1;
  const who = students ? (one ? "STUDENT IS" : "STUDENTS ARE") : one ? "PERSON IS" : "PEOPLE ARE";
  return `${word(waiting.length)} ${who} WAITING ON A REPLY.`;
}

/** The advisor's line under MESSAGES.: what the filter shows, and who is new. */
function advisorLine(conversations, filter) {
  if (!filter) return "STUDENTS AND ALUMNI, NEWEST FIRST.";
  const waiting = (conversations ?? []).filter((c) => c.unreadCount > 0);
  const label = filter.toUpperCase();
  if (waiting.length === 0) return `${label}. NEWEST FIRST.`;
  if (waiting.length === 1) return `${label}. ONE NEW, FROM ${firstName(waiting[0].other).toUpperCase()}.`;
  return `${label}. ${word(waiting.length)} NEW.`;
}

/** The student's line under MESSAGES.: their new replies, if any. */
function studentLine(conversations) {
  const waiting = (conversations ?? []).filter((c) => c.unreadCount > 0);
  if (waiting.length === 0) return "Your conversations, newest first.";
  if (waiting.length === 1) return `One new reply, from ${firstName(waiting[0].other)}.`;
  return `${sentenceWord(waiting.length)} new replies.`;
}

/** The open conversation: its header, the thread, and the box to write in. */
function Thread({ conversation, conversationId, viewerRole, backTo }) {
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
      <ThreadHeader conversation={conversation} conversationId={conversationId} viewerRole={viewerRole} backTo={backTo} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" data-testid="thread-scroll">
        {error && <p role="alert" className="m-auto text-[13.5px] text-rose">{error}</p>}
        {!error && !messages && <p className="m-auto text-[13.5px] text-muted-ink">Loading messages…</p>}
        {!error && messages && <MessageList messages={messages} />}
      </div>
      <Composer name={conversation?.other.name ?? "them"} onSend={(body) => send(conversationId, body)} />
    </>
  );
}

/** The right pane: the open thread, a not-found line, or the prompt to choose one. */
function ThreadPane({ id, conversations, viewerRole, backTo, className }) {
  const open = conversations?.find((c) => c.id === id) ?? null;
  return (
    <section aria-label="Conversation" className={cn("min-h-0 min-w-0 flex-col bg-canvas/40", className)}>
      {id != null && !(conversations && !open) ? (
        <Thread key={id} conversation={open} conversationId={id} viewerRole={viewerRole} backTo={backTo} />
      ) : (
        <div className="m-auto flex flex-col items-center gap-3 px-6 text-center">
          {id == null && <MessageSquare className="size-7 text-muted-ink-2" aria-hidden="true" />}
          <p className="text-[13.5px] text-muted-ink">
            {id != null ? "That conversation was not found." : "Choose a conversation, or start a new message."}
          </p>
        </div>
      )}
    </section>
  );
}

/** The conversation list in its pane, or the loading line before the chat has loaded. */
function ListPane({ list, id, filter, className, children }) {
  return (
    <aside aria-label="Conversations" className={cn("min-h-0 flex-col overflow-y-auto", className)}>
      {list === null ? (
        <p className="px-4 py-6 text-[13.5px] text-muted-ink">Loading conversations…</p>
      ) : (
        <ConversationList conversations={list} activeId={id} filter={filter} />
      )}
      {children}
    </aside>
  );
}

/** The heavy hero over an advisor's or an alum's inbox, with New message at its foot. */
function Hero({ title, line, children }) {
  return (
    <header className="border-b-2 border-ink pb-6">
      <h1 className="text-[56px] leading-[0.9] font-black tracking-[-0.045em] text-ink md:text-[80px]">{title}</h1>
      <p className="mt-3 text-[20px] leading-tight font-black tracking-[-0.03em] text-ink md:text-[26px]">{line}</p>
      <div className="mt-4 flex justify-end">{children}</div>
    </header>
  );
}

/**
 * A student's Messages, in two columns: MESSAGES., New message and the
 * conversations on the left; on the right `children` (the Alumni Center, the
 * open thread, or the advisor and their thread).
 */
function StudentColumns({ lede, list, id, filter, onPick, listNote, hideListOnSmall, children }) {
  return (
    <div className="grid min-h-screen grid-cols-1 md:grid-cols-[360px_1fr]">
      <div
        className={cn(
          "min-w-0 flex-col gap-4 border-hairline bg-white/60 px-5 py-8 md:flex md:border-r",
          hideListOnSmall ? "hidden" : "flex",
        )}
      >
        <div>
          <h1 className="text-[48px] leading-[0.9] font-black tracking-[-0.045em] text-ink">MESSAGES.</h1>
          <p className="mt-2 text-[14.5px] text-ink-2">{lede}</p>
        </div>
        <div className="flex justify-end">
          <NewMessageDialog onPick={onPick} />
        </div>
        <div className="flex items-baseline justify-between px-1">
          <h2 className="eyebrow">{filter === "advisors" ? "Advisor conversations" : "Conversations"}</h2>
          {list && <span className="text-[12px] text-muted-ink-2 tnum">{list.length}</span>}
        </div>
        <ListPane list={list} id={id} filter={filter} className="phone-card flex">
          {listNote}
        </ListPane>
      </div>
      <div className={cn("min-w-0 flex-col md:flex", hideListOnSmall ? "flex" : "hidden")}>{children}</div>
    </div>
  );
}

/**
 * Messages > Advisors for a student: the advisor's card (next session from the
 * appointments) above the thread with them. The advisors are those in the
 * conversations plus the advisor of the student's appointments.
 */
function StudentAdvisors({ id, list, conversations, onPick }) {
  const { data: appointments } = useLoad(() => fetchMyAppointments().catch(() => []));
  const advisorConvos = list ?? [];
  const opened = conversations?.find((c) => c.id === id && c.other?.role === "ADVISOR") ?? null;
  const booked = nextMeeting(appointments)?.appointment ?? appointments?.[0] ?? null;
  const fromAppointment = booked && {
    userId: booked.withId,
    name: booked.withName,
    character: booked.withCharacter ?? null,
  };
  const chosenId = opened?.other.userId ?? fromAppointment?.userId ?? advisorConvos[0]?.other.userId;
  const convo = advisorConvos.find((c) => c.other.userId === chosenId) ?? null;
  const advisor = convo
    ? { ...convo.other, subtitle: convo.other.subtitle || "Advisor" }
    : fromAppointment && { ...fromAppointment, subtitle: "Advisor" };
  const threadId = id ?? convo?.id ?? null;

  const lede = advisor ? `${advisor.name}, your advisor.` : "Your advisors, and any who write to you.";
  const note = (
    <p className="m-3 rounded-[12px] border border-dashed border-hairline-strong px-3.5 py-3 text-[12.5px] leading-relaxed text-muted-ink">
      <b className="text-ink-2">Sessions are not booked here.</b>{" "}
      {advisor ? firstNameOf(advisor.name) : "Your advisor"} schedules them; the next one and your past sessions are in
      Advising sessions on My Path.
    </p>
  );

  return (
    <StudentColumns lede={lede} list={list} id={threadId} filter="advisors" onPick={onPick} listNote={note} hideListOnSmall={id != null}>
      <div className="flex min-h-screen flex-col gap-5 px-5 py-8 md:px-8">
        {advisor ? (
          <AdvisorCard advisor={advisor} appointments={appointments} conversationId={convo?.id ?? null} />
        ) : (
          list !== null && (
            <p className="text-[14px] text-muted-ink">No advisor yet. One shows up here the first time they write to you.</p>
          )
        )}
        {threadId != null && (
          <ThreadPane
            id={threadId}
            conversations={conversations}
            viewerRole="STUDENT"
            backTo="/messages/advisors"
            className="phone-card flex h-[calc(100dvh-320px)] min-h-[420px] overflow-hidden"
          />
        )}
      </div>
    </StudentColumns>
  );
}

/**
 * Messages, for every role (SCRUM-212). `filter` (alumni, advisors, students
 * or null) comes from MessagesRoute. A student sees their conversations beside
 * the Alumni Center, or the open thread; Alumni fills the page with the Alumni
 * Center and Advisors shows their advisor and the thread with them. An advisor
 * sees MESSAGES. over the inbox (only students under Students), or the Alumni
 * Center with their extras under Alumni. An alum is greeted over the inbox.
 */
export function MessagesPage({ filter = null }) {
  const { session, logout } = useAuth();
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { conversations, start } = useChat();
  const id = conversationId != null ? Number(conversationId) : null;
  const role = sessionRole(session);

  const chrome = chromeFor(role, session, undefined);
  // Nothing in the page's own sidebar is "current" here: the shell marks Messages and its sub-item from the URL.
  const sections = chrome.sections.map((section) => ({
    ...section,
    items: section.items.map((item) => ({ ...item, active: false })),
  }));
  const list = conversations && filter ? conversations.filter((c) => c.other?.role === ROLE_OF[filter]) : conversations;
  const backTo = filter ? `/messages/${filter}` : "/messages";

  async function pick(person) {
    const summary = await start({ userId: person.userId });
    navigate(`/messages/${summary.id}`);
  }

  const shell = (children, fullBleed = false) => (
    <AppShell sections={sections} user={chrome.user} onSignOut={logout} fullBleed={fullBleed}>
      {children}
    </AppShell>
  );

  if (id == null && filter === "alumni" && (role === "STUDENT" || role === "ADVISOR")) {
    return shell(<AlumniCenter role={role} variant="page" />, true);
  }

  if (role === "STUDENT") {
    if (filter === "advisors") {
      return shell(<StudentAdvisors id={id} list={list} conversations={conversations} onPick={pick} />, true);
    }
    return shell(
      <StudentColumns
        lede={id == null ? studentLine(list) : "Your conversations, newest first."}
        list={list}
        id={id}
        filter={filter}
        onPick={pick}
        hideListOnSmall={id != null}
      >
        {id == null ? (
          <AlumniCenter role="STUDENT" variant="panel" />
        ) : (
          <div className="flex min-h-screen flex-col px-5 py-8 md:px-8">
            <ThreadPane
              id={id}
              conversations={conversations}
              viewerRole="STUDENT"
              backTo={backTo}
              className="phone-card flex h-[calc(100dvh-64px)] min-h-[420px] overflow-hidden"
            />
          </div>
        )}
      </StudentColumns>,
      true,
    );
  }

  const hero =
    role === "ALUMNI" ? (
      <Hero title={`${partOfDay()}, ${firstName({ name: session?.displayName }).toUpperCase()}.`} line={waitingLine(conversations)}>
        <NewMessageDialog onPick={pick} />
      </Hero>
    ) : (
      <Hero title="MESSAGES." line={advisorLine(list, filter)}>
        <NewMessageDialog onPick={pick} />
      </Hero>
    );

  return shell(
    <>
      {hero}
      <div className="phone-card mt-6 grid h-[calc(100dvh-300px)] min-h-[420px] grid-cols-1 overflow-hidden md:grid-cols-[320px_1fr]">
        <ListPane list={list} id={id} filter={filter} className={cn("border-hairline md:flex md:border-r", id != null ? "hidden" : "flex")} />
        <ThreadPane
          id={id}
          conversations={conversations}
          viewerRole={role}
          backTo={backTo}
          className={cn("md:flex", id != null ? "flex" : "hidden")}
        />
      </div>
    </>,
  );
}
