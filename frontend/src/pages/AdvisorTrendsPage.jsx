import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { advisorSections, advisorShellUser } from "@/components/advisor/advisorNav";
import { InsightsView } from "@/components/advisor/InsightsView";
import { StudentsHeader } from "@/components/advisor/StudentsHeader";
import { cn } from "@/lib/utils";

const SECTIONS = advisorSections("students");

const VIEWS = {
  hiring: {
    label: "Hiring",
    to: "/advisor/students?tab=insights",
    lede: "WHERE STUDENTS APPLY, WHERE ALUMNI LAND.",
  },
  outcomes: {
    label: "Outcomes",
    to: "/advisor/students?tab=insights&view=outcomes",
    lede: "HOW APPLICATIONS ARE CONVERTING.",
  },
};

/** The Hiring and Outcomes switch at the right of the Insights header. */
function ViewSwitch({ view }) {
  return (
    <nav aria-label="Insights views" className="inline-flex rounded-xl bg-[#eeede9] p-1">
      {Object.entries(VIEWS).map(([key, item]) => (
        <Link
          key={key}
          to={item.to}
          aria-current={key === view ? "page" : undefined}
          className={cn(
            "rounded-lg px-4 py-1.5 text-[14px] font-semibold text-muted-ink transition-colors hover:text-ink",
            key === view && "bg-white text-ink shadow-sm",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * Students > Insights (frames 21 and 22): Hiring, where students apply and
 * alumni land, and Outcomes (`&view=outcomes`), how applications convert.
 */
export function AdvisorTrendsPage() {
  const { session, logout } = useAuth();
  const [params] = useSearchParams();
  const view = params.get("view") === "outcomes" ? "outcomes" : "hiring";
  const crumbs = [
    { label: "Students", to: "/advisor/students" },
    { label: "Insights", to: VIEWS.hiring.to },
    { label: VIEWS[view].label },
  ];

  return (
    <AppShell sections={SECTIONS} user={advisorShellUser(session)} onSignOut={logout}>
      <StudentsHeader
        tab="insights"
        crumbs={crumbs}
        title="INSIGHTS."
        lede={VIEWS[view].lede}
        actions={<ViewSwitch view={view} />}
      />
      <div className="mt-6">
        <InsightsView key={view} view={view} />
      </div>
    </AppShell>
  );
}
