import { Download } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { StartHuddleButton } from "@/components/advisor/StartHuddleButton";
import { Initials, Panel, Pill, TableHead } from "@/components/PagePanel";
import { Button } from "@/components/ui/button";
import { downloadText, toCsv } from "@/lib/csv";
import { initialsOf, todayIsoDate } from "@/lib/format";

/** The CSV's nine columns (moved here from Reports). The table draws its own headings, in HEADINGS below. */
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
