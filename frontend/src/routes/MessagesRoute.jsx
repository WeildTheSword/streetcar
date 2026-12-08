import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { AlumniDirectoryPage } from "@/pages/AlumniDirectoryPage";
import { MessagesPage } from "@/pages/MessagesPage";
import { StudentAlumniPage } from "@/pages/StudentAlumniPage";

/**
 * /messages and its filters. The Alumni filter (/messages/alumni, or
 * /messages?in=alumni) shows a student's or an advisor's alumni page; every
 * other case is the inbox. An open thread (/messages/:conversationId) stays
 * the inbox whatever its ?in= says, since ?in= there only marks the sub-item.
 */
export function MessagesRoute() {
  const { session } = useAuth();
  const { pathname } = useLocation();
  const { conversationId } = useParams();
  const [params] = useSearchParams();
  const filter = conversationId ? null : (pathname.split("/")[2] ?? params.get("in"));

  if (filter === "alumni") {
    const role = sessionRole(session);
    if (role === "STUDENT") return <StudentAlumniPage />;
    if (role === "ADVISOR") return <AlumniDirectoryPage />;
  }
  return <MessagesPage />;
}
