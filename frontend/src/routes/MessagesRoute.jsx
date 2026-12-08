import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { MessagesPage } from "@/pages/MessagesPage";

const FILTERS = ["alumni", "advisors", "students"];

/**
 * /messages and its filters: /messages/<filter>, or ?in=<filter> on /messages
 * and on an open thread (/messages/:conversationId), where it also marks the
 * sub-item. Every case is MessagesPage, told the filter; it shows the Alumni
 * Center, the advisors or one kind of thread from it (SCRUM-212). An alum has
 * no sub-items, so their inbox is never filtered.
 */
export function MessagesRoute() {
  const { session } = useAuth();
  const { pathname } = useLocation();
  const { conversationId } = useParams();
  const [params] = useSearchParams();
  const segment = conversationId ? null : pathname.split("/")[2];
  const asked = FILTERS.includes(segment) ? segment : params.get("in");
  const filter = sessionRole(session) !== "ALUMNI" && FILTERS.includes(asked) ? asked : null;
  return <MessagesPage filter={filter} />;
}
