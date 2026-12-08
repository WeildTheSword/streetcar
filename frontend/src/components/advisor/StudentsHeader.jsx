import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "roster", label: "Roster", to: "/advisor/students" },
  { key: "profiles", label: "Profiles", to: "/advisor/students?tab=profiles" },
  { key: "insights", label: "Insights", to: "/advisor/students?tab=insights" },
];

const CAPS = "font-black tracking-[-0.045em] text-ink uppercase";

/**
 * The Students place's hero, shared by its three tabs: breadcrumbs when deeper
 * than a tab, the heavy caps title and line, the Roster, Profiles and Insights
 * tabs (driven by `?tab=`), and the view's own actions on the right.
 */
export function StudentsHeader({ tab, title, lede, crumbs, actions }) {
  return (
    <header className="border-b-2 border-ink pb-7">
      {crumbs && (
        <nav aria-label="Breadcrumb" className="mb-3">
          <ol className="flex flex-wrap items-center gap-1.5 text-[13.5px]">
            {crumbs.map((crumb, index) => (
              <li
                key={crumb.label}
                className={cn("flex items-center gap-1.5", index === 0 ? "font-semibold text-burgundy" : "text-muted-ink")}
              >
                {index > 0 && <ChevronRight className="size-3.5 text-muted-ink-2" aria-hidden="true" />}
                {crumb.to ? (
                  <Link to={crumb.to} className="hover:underline">{crumb.label}</Link>
                ) : (
                  <span aria-current="page">{crumb.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <h1 className={cn("text-[clamp(52px,7vw,84px)] leading-[0.92]", CAPS)}>{title}</h1>
      {lede && <p className={cn("mt-3 text-[clamp(22px,2.4vw,28px)] leading-tight", CAPS)}>{lede}</p>}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Students views" className="inline-flex rounded-xl border border-hairline bg-white p-1">
          {TABS.map((item) => (
            <Link
              key={item.key}
              to={item.to}
              aria-current={item.key === tab ? "page" : undefined}
              className={cn(
                "rounded-lg px-4 py-1.5 text-[14px] font-semibold text-muted-ink transition-colors hover:text-ink",
                item.key === tab && "bg-ink text-white hover:text-white",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        {actions}
      </div>
    </header>
  );
}
