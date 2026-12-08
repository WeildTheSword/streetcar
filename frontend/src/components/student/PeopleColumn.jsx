import { Link } from "react-router-dom";
import { useChat } from "@/chat/useChat";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { ConcernsCard } from "@/components/student/ConcernsCard";
import { listTime } from "@/lib/chatFormat";
import { cn } from "@/lib/utils";

/* how many of the newest conversations Latest replies shows */
const LATEST = 3;
const ROLE_LABEL = { STUDENT: "Student", ALUMNI: "Alumni", ADVISOR: "Advisor" };

const newestFirst = (list) => [...list].sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));

/** One conversation: who, what they do, when, and the last line, opening its thread. */
function Reply({ convo }) {
  const { other, lastMessage, unreadCount } = convo;
  const unread = unreadCount > 0;
  return (
    <li>
      <Link
        to={`/messages/${convo.id}`}
        className="flex items-start gap-3 rounded-[8px] px-1 py-3 transition-colors hover:bg-canvas focus-visible:ring-[3px] focus-visible:ring-burgundy/25 focus-visible:outline-none"
      >
        <PersonAvatar person={other} size={40} />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex items-baseline justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              {unread && <span role="img" aria-label={`${unreadCount} unread`} className="size-[7px] shrink-0 rounded-full bg-burgundy" />}
              <span className={cn("truncate text-[14.5px] text-ink", unread ? "font-bold" : "font-semibold")}>{other.name}</span>
            </span>
            {lastMessage && (
              <span className={cn("shrink-0 text-[12px] tnum", unread ? "font-semibold text-burgundy" : "text-muted-ink-2")}>
                {listTime(lastMessage.sentAt)}
              </span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-[12px] text-muted-ink-2">{other.subtitle || ROLE_LABEL[other.role]}</span>
          <span className={cn("mt-1 block truncate text-[13px]", unread ? "font-semibold text-ink" : "text-ink-2")}>
            {lastMessage ? `${lastMessage.mine ? "You: " : ""}${lastMessage.body}` : "No messages yet"}
          </span>
        </span>
      </Link>
    </li>
  );
}

function LatestReplies({ conversations }) {
  let body;
  if (conversations === null) body = <p className="mt-3 text-[13.5px] text-muted-ink">Loading your messages…</p>;
  else if (conversations.length === 0) body = <p className="mt-3 text-[13.5px] text-muted-ink">No conversations yet.</p>;
  else {
    body = (
      <ul aria-label="Latest replies" className="mt-1 flex flex-col divide-y divide-hairline">
        {newestFirst(conversations)
          .slice(0, LATEST)
          .map((convo) => (
            <Reply key={convo.id} convo={convo} />
          ))}
      </ul>
    );
  }
  return (
    <div className="phone-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="eyebrow">Latest replies</h3>
        <Link to="/messages" className="text-[13.5px] font-semibold text-burgundy hover:underline">
          Open Messages
        </Link>
      </div>
      {body}
    </div>
  );
}

/**
 * My Path's PEOPLE column (frames 17 and 19): the newest conversations from
 * Messages, each opening its thread, then On your mind (ConcernsCard, as it
 * was). `concerns` are the student's saved ones.
 */
export function PeopleColumn({ concerns }) {
  const { conversations } = useChat();
  const fresh = (conversations ?? []).filter((c) => c.unreadCount > 0).length;
  return (
    <section aria-labelledby="people-title" className="flex min-w-0 flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="people-title" className="text-[30px] leading-none font-black tracking-[-0.04em] text-ink">
          PEOPLE
        </h2>
        {fresh > 0 && (
          <span className="text-[13.5px] text-muted-ink">
            {fresh} new {fresh === 1 ? "reply" : "replies"}
          </span>
        )}
      </div>
      <LatestReplies conversations={conversations ?? null} />
      <ConcernsCard concerns={concerns} />
    </section>
  );
}
