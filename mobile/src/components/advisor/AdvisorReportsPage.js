import { Text, View } from "react-native";
import { Loadable, Screen, styles as ui } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { Empty, PageHead, Panel, Pill, text } from "./parts";
import { StudentLink } from "./StudentLink";

const load = () => api.studentReports();

/** Reports: one row per student account and their activity. (The website's CSV download has no phone equivalent.) */
export function AdvisorReportsPage() {
  const { data, error, loading, reload } = useLoad(load);
  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <PageHead title="Reports" lede="Every student account and their activity, one row each." />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(rows) => (
          <Panel title="Students" meta={`${rows.length} accounts`}>
            {rows.length === 0 && <Empty>No student accounts yet.</Empty>}
            {rows.map((r, i) => (
              <View key={r.id}>
                {i > 0 && <View style={ui.divider} />}
                <View style={ui.row}>
                  <View style={{ flex: 1 }}>
                    <StudentLink id={r.id} name={r.name} />
                    <Text style={text.sub}>
                      {r.email}
                      {r.classYear ? ` · ${r.classYear}` : ""}
                    </Text>
                  </View>
                  {r.resume ? <Pill tone="mint">Resume on file</Pill> : <Pill>No resume</Pill>}
                </View>
                <Text style={[text.sub, { marginTop: 4 }]}>
                  {r.submissions} submissions · {r.applications} applications · {r.offers} offers · {r.appointments} appointments · {r.conversations} conversations
                </Text>
              </View>
            ))}
          </Panel>
        )}
      </Loadable>
    </Screen>
  );
}
