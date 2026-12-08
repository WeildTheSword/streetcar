import { StudentLink } from "@/components/advisor/StudentLink";
import { BarRow, Initials, LoadError, Panel, StatTile, TableHead } from "@/components/PagePanel";
import { useLoad } from "@/hooks/useLoad";
import { APPLICATION_STATUSES } from "@/lib/applicationStatus";
import { formatDate, initialsOf } from "@/lib/format";
import { fetchHiringTrends, fetchOutcomes } from "@/services/advisorService";

const maxOf = (rows, key) => rows.reduce((max, row) => Math.max(max, row[key]), 0);
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** A panel of bar rows, or a line saying there is nothing to show. */
function BarPanel({ title, meta, rows, empty, label, value, detail, ariaLabel }) {
  const max = maxOf(rows, value);
  return (
    <Panel title={title} meta={meta}>
      {rows.length === 0 ? (
        <p className="text-[13px] text-muted-ink">{empty}</p>
      ) : (
        <ul className="flex flex-col" aria-label={ariaLabel}>
          {rows.map((row) => (
            <BarRow key={row[label]} label={row[label]} value={row[value]} max={max} detail={detail?.(row)} />
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Hiring (frame 21): where students apply, and where alumni work and live. */
function HiringView() {
  const { data: trends, error, reload } = useLoad(fetchHiringTrends);
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!trends) return <p className="text-[13.5px] text-muted-ink">Loading hiring trends…</p>;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid max-w-[760px] grid-cols-3 gap-3" role="group" aria-label="Hiring totals">
        <StatTile label="Student applications" value={trends.totalApplications} />
        <StatTile label="Companies" value={trends.studentApplications.length} />
        <StatTile label="Alumni on Streetcar" value={trends.totalAlumni} />
      </div>

      <BarPanel
        title="Student applications by company"
        meta={`${trends.totalApplications} applications`}
        rows={trends.studentApplications}
        empty="No student has tracked an application yet."
        label="company"
        value="applications"
        detail={(row) => `${row.interviews} interviews · ${row.offers} offers`}
        ariaLabel="Student applications by company"
      />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <BarPanel
          title="Alumni by employer"
          meta={`${trends.alumniEmployers.length} employers`}
          rows={trends.alumniEmployers}
          empty="No alumni employers on file."
          label="employer"
          value="alumni"
          ariaLabel="Alumni by employer"
        />
        <BarPanel
          title="Alumni by city"
          meta={`${trends.alumniCities.length} cities`}
          rows={trends.alumniCities}
          empty="No alumni cities on file."
          label="city"
          value="alumni"
          ariaLabel="Alumni by city"
        />
      </div>
    </div>
  );
}

/** Outcomes (frame 22, moved here from the Outcomes page): the funnel, the offers, and who is applying. */
function OutcomesView() {
  const { data: outcomes, error, reload } = useLoad(fetchOutcomes);
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!outcomes) return <p className="text-[13.5px] text-muted-ink">Loading outcomes…</p>;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-6" role="group" aria-label="Application funnel">
        <StatTile label="Total" value={outcomes.total} />
        {APPLICATION_STATUSES.map((status) => (
          <StatTile key={status.value} label={status.label} value={outcomes.funnel[status.value] ?? 0} />
        ))}
        <StatTile label="Offer rate" value={`${outcomes.offerRate}%`} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.3fr]">
        <Panel title="Offers" meta={plural(outcomes.offers.length, "offer", "offers")}>
          {outcomes.offers.length === 0 ? (
            <p className="text-[13px] text-muted-ink">No offers yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-hairline">
              {outcomes.offers.map((offer) => (
                <li
                  key={`${offer.studentId}-${offer.company}-${offer.roleTitle}`}
                  className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0"
                >
                  <Initials>{initialsOf(offer.studentName)}</Initials>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="text-[13px]">
                      <StudentLink id={offer.studentId} name={offer.studentName} />
                    </div>
                    <div className="text-[12px] text-ink-2">
                      {offer.company} · {offer.roleTitle}
                    </div>
                  </div>
                  <span className="text-[11.5px] text-muted-ink tnum">{formatDate(offer.appliedOn)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="By student"
          meta={`${plural(outcomes.byStudent.length, "student", "students")} · each name opens the record`}
        >
          {outcomes.byStudent.length === 0 ? (
            <p className="text-[13px] text-muted-ink">No student has tracked an application yet.</p>
          ) : (
            <table className="w-full border-collapse">
              <TableHead headings={["Student", "Applications", "Interviews", "Offers"]} />
              <tbody>
                {outcomes.byStudent.map((row) => (
                  <tr key={row.studentId} className="border-b border-hairline last:border-0">
                    <td className="py-2.5 pr-3 text-[13px]">
                      <StudentLink id={row.studentId} name={row.studentName} />
                    </td>
                    <td className="py-2.5 pr-3 text-[13px] text-ink tnum">{row.applications}</td>
                    <td className="py-2.5 pr-3 text-[13px] text-ink tnum">{row.interviews}</td>
                    <td className="py-2.5 text-[13px] text-ink tnum">{row.offers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>
    </div>
  );
}

/** Students > Insights: `view` "outcomes" shows Outcomes, anything else Hiring. */
export function InsightsView({ view }) {
  return view === "outcomes" ? <OutcomesView /> : <HiringView />;
}
