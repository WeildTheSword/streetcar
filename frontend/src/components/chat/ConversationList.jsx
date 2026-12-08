import { Link } from "react-router-dom";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { listTime } from "@/lib/chatFormat";
import { cn } from "@/lib/utils";

const ROLE_LABEL = { STUDENT: "Student", ALUMNI: "Alumni", ADVISOR: "Advisor" };

/**
 * The left pane: each conversation with its last message, time and an unread
 * dot, and an advisor marked as one. Under a filter (alumni, advisors or
 * students) each link carries ?in=<filter>, so the sub-item stays chosen.
 */
export function ConversationList({ conversations, activeId, filter = null }) {
  if (conversations.length === 0) {
    return (
      <p className="px-4 py-6 text-[13.5px] text-muted-ink">
        No conversations yet. Choose New message to start one.
      </p>
    );
  }
  return (
    <ul className="flex flex-col">
      {conversations.map((convo) => {
        const { other, lastMessage, unreadCount } = convo;
        const active = convo.id === activeId;
        return (
          <li key={convo.id}>
            <Link
              to={`/messages/${convo.id}${filter ? `?in=${filter}` : ""}`}
              aria-current={active ? "true" : undefined}
              className={cn(
                "flex items-center gap-3 border-b border-hairline px-4 py-3 transition-colors",
                "hover:bg-sidebar-bg focus-visible:ring-[3px] focus-visible:ring-burgundy/25 focus-visible:outline-none",
                active && "bg-sidebar-bg",
              )}
            >
              <PersonAvatar person={other} size={40} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className={cn("truncate text-[14px] text-ink", unreadCount > 0 ? "font-bold" : "font-semibold")}>
                      {other.name}
                    </span>
                    {other.role === "ADVISOR" && (
                      <span
                        data-slot="role-tag"
                        className="shrink-0 rounded-[4px] bg-sky/12 px-1.5 py-px text-[9.5px] font-bold tracking-[0.12em] text-[#0369a1] uppercase"
                      >
                        Advisor
                      </span>
                    )}
                  </span>
                  {lastMessage && (
                    <span className="shrink-0 text-[11.5px] text-muted-ink-2 tnum">{listTime(lastMessage.sentAt)}</span>
                  )}
                </span>
                <span className="block truncate text-[11.5px] text-muted-ink-2">
                  {other.subtitle || ROLE_LABEL[other.role]}
                </span>
                <span className="mt-1 flex items-center gap-2">
                  <span className={cn("min-w-0 flex-1 truncate text-[13px]", unreadCount > 0 ? "font-medium text-ink" : "text-muted-ink")}>
                    {lastMessage ? `${lastMessage.mine ? "You: " : ""}${lastMessage.body}` : "No messages yet"}
                  </span>
                  {unreadCount > 0 && (
                    <span role="img" aria-label={`${unreadCount} unread`} className="size-[8px] shrink-0 rounded-full bg-burgundy" />
                  )}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
