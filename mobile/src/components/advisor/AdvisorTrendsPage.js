import { View } from "react-native";
import { Loadable, Screen } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { BarRow, Empty, PageHead, Panel, StatTile } from "./parts";

const load = () => api.hiringTrends();
const maxOf = (rows, key) => rows.reduce((max, row) => Math.max(max, row[key]), 0);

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

/** Internal Hiring Trends: where students are applying, and where alumni work and live. */
export function AdvisorTrendsPage() {
  const { data, error, loading, reload } = useLoad(load);
  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <PageHead title="Internal Hiring Trends" lede="Where Tulane students are applying, and where Tulane alumni have landed." />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(t) => (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <StatTile label="Student applications" value={t.totalApplications} />
              <StatTile label="Companies" value={t.studentApplications.length} />
              <StatTile label="Alumni on Streetcar" value={t.totalAlumni} />
            </View>
            <BarPanel
              title="Student applications by company"
              meta={`${t.totalApplications} applications`}
              rows={t.studentApplications}
              empty="No student has tracked an application yet."
              label="company"
              value="applications"
              detail={(row) => `${row.interviews} interviews · ${row.offers} offers`}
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
          </>
        )}
      </Loadable>
    </Screen>
  );
}
