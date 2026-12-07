import { Text, View } from "react-native";
import { Loadable, Screen, styles as ui } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { Empty, Initials, PageHead, Panel, StatTile, text } from "./parts";
import { StudentLink } from "./StudentLink";
import { formatDate, initialsOf } from "./format";
import { APPLICATION_STATUSES } from "./status";

const load = () => api.outcomes();

/** Outcomes: the application funnel across every student, the offers, and who is applying. */
export function AdvisorOutcomesPage() {
  const { data, error, loading, reload } = useLoad(load);
  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <PageHead title="Outcomes" lede="How student applications are converting, across every student account." />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(o) => (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <StatTile label="Total" value={o.total} />
              {APPLICATION_STATUSES.map((s) => (
                <StatTile key={s.value} label={s.label} value={o.funnel[s.value] ?? 0} />
              ))}
              <StatTile label="Offer rate" value={`${o.offerRate}%`} />
            </View>

            <Panel title="Offers" meta={`${o.offers.length} offers`}>
              {o.offers.length === 0 && <Empty>No offers yet.</Empty>}
              {o.offers.map((offer, i) => (
                <View key={`${offer.studentId}-${offer.company}-${offer.roleTitle}`}>
                  {i > 0 && <View style={ui.divider} />}
                  <View style={ui.row}>
                    <Initials>{initialsOf(offer.studentName)}</Initials>
                    <View style={{ flex: 1 }}>
                      <StudentLink id={offer.studentId} name={offer.studentName} />
                      <Text style={text.sub}>
                        {offer.company} · {offer.roleTitle}
                      </Text>
                    </View>
                    <Text style={text.meta}>{formatDate(offer.appliedOn)}</Text>
                  </View>
                </View>
              ))}
            </Panel>

            <Panel title="By student" meta={`${o.byStudent.length} students applying`}>
              {o.byStudent.length === 0 && <Empty>No student has tracked an application yet.</Empty>}
              {o.byStudent.map((row, i) => (
                <View key={row.studentId}>
                  {i > 0 && <View style={ui.divider} />}
                  <StudentLink id={row.studentId} name={row.studentName} />
                  <Text style={text.sub}>
                    {row.applications} applications · {row.interviews} interviews · {row.offers} offers
                  </Text>
                </View>
              ))}
            </Panel>
          </>
        )}
      </Loadable>
    </Screen>
  );
}
