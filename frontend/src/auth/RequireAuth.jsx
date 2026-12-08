import { Navigate, Outlet, useLocation } from "react-router-dom";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";

// Where a signed-in user lands when they reach a page meant for another role.
const HOME_BY_ROLE = { ADVISOR: "/advisor", STUDENT: "/student", ALUMNI: "/messages" };

/**
 * Gates the app behind sign-in, and holds students at the fingerprint splash
 * until they have completed it.
 */
export function RequireAuth({ role }) {
  const { session } = useAuth();
  const location = useLocation();

  if (!session) {
    return <Navigate to="/sign-in" replace state={{ from: location }} />;
  }

  const currentRole = sessionRole(session);
  if (role && currentRole !== role) {
    return <Navigate to={HOME_BY_ROLE[currentRole] ?? "/student"} replace />;
  }

  // A new account makes its character before onboarding, so that page is exempt from the gate.
  const preOnboarding = ["/onboarding", "/character"];
  const needsOnboarding = currentRole === "STUDENT" && !session.onboarded;
  if (needsOnboarding && !preOnboarding.includes(location.pathname)) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}
