import { Text, View } from "react-native";
import { TileGrid, StatTile } from "../kit";
import { Loadable, styles as ui } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { BarRow, Empty, Initials, Panel, text } from "./parts";
import { StudentLink } from "./StudentLink";
import { formatDate, initialsOf } from "./format";
import { APPLICATION_STATUSES } from "./status";

const loadHiring = () => api.hiringTrends();
const loadOutcomes = () => api.outcomes();
const maxOf = (rows, key) => rows.reduce((max, row) => Math.max(max, row[key]), 0);
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** A panel of bar rows, or a line saying there is nothing to show. */
function BarPanel({ title, meta, rows, empty, label, value, detail }) {
  const max = maxOf(rows, value);
  return (
    <Panel title={title} meta={meta}>
      {rows.length === 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        rows.map((row) => (
          <BarRow key={row[label]} label={row[label]} value={row[value]} max={max} detail={detail?.(row)} />
        ))
      )}
    </Panel>
  );
}

/** Hiring (A34, A35): where students apply, and where alumni work and live, stacked. */
function Hiring() {
  const { data, error, loading, reload } = useLoad(loadHiring);
  return (
    <Loadable loading={loading} error={error} data={data} onRetry={reload}>
      {(t) => (
        <View style={{ gap: 14 }}>
          <TileGrid columns={3}>
            <StatTile label="Student applications" value={t.totalApplications} />
            <StatTile label="Companies" value={t.studentApplications.length} />
            <StatTile label="Alumni on Streetcar" value={t.totalAlumni} />
          </TileGrid>
          <BarPanel
            title="Student applications by company"
            meta={`${t.totalApplications} applications`}
            rows={t.studentApplications}
            empty="No student has tracked an application yet."
            label="company"
            value="applications"
            detail={(row) => `${plural(row.interviews, "interview", "interviews")} · ${plural(row.offers, "offer", "offers")}`}
          />
          <BarPanel
            title="Alumni by employer"
            meta={`${t.alumniEmployers.length} employers`}
            rows={t.alumniEmployers}
            empty="No alumni employers on file."
            label="employer"
            value="alumni"
          />
          <BarPanel
            title="Alumni by city"
            meta={`${t.alumniCities.length} cities`}
            rows={t.alumniCities}
            empty="No alumni cities on file."
            label="city"
            value="alumni"
          />
        </View>
      )}
    </Loadable>
  );
}

/** Outcomes (A36, A37): the funnel 3 by 2, the offers, and who is applying as rows. */
function Outcomes() {
  const { data, error, loading, reload } = useLoad(loadOutcomes);
  return (
    <Loadable loading={loading} error={error} data={data} onRetry={reload}>
      {(o) => (
        <View style={{ gap: 14 }}>
          <TileGrid columns={3}>
            <StatTile label="Total" value={o.total} />
            {APPLICATION_STATUSES.map((s) => (
              <StatTile key={s.value} label={s.label} value={o.funnel[s.value] ?? 0} />
            ))}
            <StatTile label="Offer rate" value={`${o.offerRate}%`} />
          </TileGrid>

          <Panel title="Offers" meta={plural(o.offers.length, "offer", "offers")}>
            {o.offers.length === 0 && <Empty>No offers yet.</Empty>}
            {o.offers.map((offer, i) => (
              <View key={`${offer.studentId}-${offer.company}-${offer.roleTitle}`}>
                {i > 0 && <View style={ui.divider} />}
                <View style={ui.row}>
                  <Initials>{initialsOf(offer.studentName)}</Initials>
                  <View style={{ flex: 1 }}>
                    <StudentLink id={offer.studentId} name={offer.studentName} />
                    <Text style={text.sub}>{`${offer.company} · ${offer.roleTitle}`}</Text>
                  </View>
                  <Text style={text.meta}>{formatDate(offer.appliedOn)}</Text>
                </View>
              </View>
            ))}
          </Panel>

          <Panel title="By student" meta={`${plural(o.byStudent.length, "student", "students")} · each name opens the record`}>
            {o.byStudent.length === 0 && <Empty>No student has tracked an application yet.</Empty>}
            {o.byStudent.map((row, i) => (
              <View key={row.studentId}>
                {i > 0 && <View style={ui.divider} />}
                <View style={ui.row}>
                  <Initials>{initialsOf(row.studentName)}</Initials>
                  <View style={{ flex: 1 }}>
                    <StudentLink id={row.studentId} name={row.studentName} />
                    <Text style={text.sub}>
                      {`${plural(row.applications, "application", "applications")} · ${plural(row.interviews, "interview", "interviews")} · ${plural(row.offers, "offer", "offers")}`}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </Panel>
        </View>
      )}
    </Loadable>
  );
}

/** Students > Insights: `view` "outcomes" shows Outcomes, anything else Hiring. */
export function InsightsView({ view }) {
  return view === "outcomes" ? <Outcomes /> : <Hiring />;
}
