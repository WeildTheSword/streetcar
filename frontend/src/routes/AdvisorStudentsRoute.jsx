import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { advisorSections, advisorShellUser } from "@/components/advisor/advisorNav";
import { AdvisorStudentsPage } from "@/pages/AdvisorStudentsPage";
import { AdvisorTrendsPage } from "@/pages/AdvisorTrendsPage";
import SubmissionsPage from "@/pages/SubmissionsPage";

const SECTIONS = advisorSections("students");

/** The academic profiles, which have no shell of their own, under the Students place. */
function ProfilesTab() {
  const { session, logout } = useAuth();
  return (
    <AppShell sections={SECTIONS} user={advisorShellUser(session)} onSignOut={logout}>
      <SubmissionsPage />
    </AppShell>
  );
}

/**
 * /advisor/students: `?tab=profiles` shows the academic profiles, `?tab=insights`
 * the hiring trends, and any other tab the roster (which reads `?student=`).
 */
export function AdvisorStudentsRoute() {
  const [params] = useSearchParams();
  const tab = params.get("tab");
  if (tab === "profiles") return <ProfilesTab />;
  if (tab === "insights") return <AdvisorTrendsPage />;
  return <AdvisorStudentsPage />;
}
