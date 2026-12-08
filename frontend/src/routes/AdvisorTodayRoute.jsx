import { useSearchParams } from "react-router-dom";
import { AdvisorAppointmentsPage } from "@/pages/AdvisorAppointmentsPage";
import { AdvisorDashboard } from "@/pages/AdvisorDashboard";
import { AdvisorLogsPage } from "@/pages/AdvisorLogsPage";

/**
 * /advisor: `?view=sessions` shows the sessions, `?view=activity` the
 * activity log, and any other view shows Today.
 */
export function AdvisorTodayRoute() {
  const [params] = useSearchParams();
  const view = params.get("view");
  if (view === "sessions") return <AdvisorAppointmentsPage />;
  if (view === "activity") return <AdvisorLogsPage />;
  return <AdvisorDashboard />;
}
