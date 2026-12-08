import { ChevronRight, Download } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { StartHuddleButton } from "@/components/advisor/StartHuddleButton";
import { Initials, Panel, Pill, TableHead } from "@/components/PagePanel";
import { Button } from "@/components/ui/button";
import { downloadText, toCsv } from "@/lib/csv";
import { initialsOf, todayIsoDate } from "@/lib/format";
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

/** The report's nine columns (moved here from Reports), shared by the CSV so the two never disagree. */
const COLUMNS = [
  { header: "Name", value: (row) => row.name },
  { header: "Email", value: (row) => row.email },
  { header: "Class year", value: (row) => row.classYear ?? "" },
  { header: "Profiles", value: (row) => row.submissions },
  { header: "Applications", value: (row) => row.applications },
  { header: "Offers", value: (row) => row.offers },
  { header: "Sessions", value: (row) => row.appointments },
  { header: "Conversations", value: (row) => row.conversations },
  { header: "Resume", value: (row) => (row.resume ? "Yes" : "No") },
];

const NUMBER_COLUMNS = ["submissions", "applications", "offers", "appointments", "conversations"];

const HEADINGS = ["Student", "Class", "Profiles", "Applications", "Offers", "Sessions", "Conversations", "Resume", "Huddle"];

/** Download CSV, for the roster's header: every student's row, whatever the search shows. */
export function RosterCsvButton({ rows }) {
  function download() {
    downloadText(`streetcar-students-${todayIsoDate()}.csv`, toCsv(COLUMNS, rows));
  }
  return (
    <Button type="button" onClick={download} disabled={!rows || rows.length === 0} className="h-10 bg-ink px-4 text-[13.5px] hover:bg-ink-2">
      <Download className="size-4" aria-hidden="true" />
      Download CSV
    </Button>
  );
}

/**
 * The roster (frame 14): one row per student with the report's columns and
 * their profile count. A row opens the record at `?student=<id>`; its icon
 * button starts a huddle with that student instead. `total` is the count
 * before any search.
 */
export function RosterTable({ rows, total }) {
  const navigate = useNavigate();
  const open = (id) => navigate(`/advisor/students?student=${id}`);

  return (
    <Panel title="Roster" meta={`Showing ${rows.length} of ${total} accounts · choose a row to open the record`}>
      {total === 0 ? (
        <p className="text-[13px] text-muted-ink">No student accounts yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <TableHead headings={HEADINGS} />
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => open(row.id)}
                  className="cursor-pointer border-b border-hairline transition-colors last:border-0 hover:bg-[#f4f3ef]"
                >
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <Initials>{initialsOf(row.name)}</Initials>
                      <div className="min-w-0 leading-tight">
                        <Link
                          to={`/advisor/students?student=${row.id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="block truncate text-[13.5px] font-semibold text-ink hover:text-burgundy"
                        >
                          {row.name}
                        </Link>
                        <span className="block truncate text-[11.5px] text-muted-ink">{row.email}</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 text-[13px] text-ink-2 tnum">{row.classYear ?? "-"}</td>
                  {NUMBER_COLUMNS.map((key) => (
                    <td key={key} className="py-2.5 pr-3 text-[13px] text-ink tnum">
                      {row[key]}
                    </td>
                  ))}
                  <td className="py-2.5 pr-3">{row.resume ? <Pill tone="mint">On file</Pill> : <Pill>None</Pill>}</td>
                  <td className="py-2.5" onClick={(event) => event.stopPropagation()}>
                    <StartHuddleButton userId={row.id} size="icon" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
