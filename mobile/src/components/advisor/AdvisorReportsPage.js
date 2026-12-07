import { useState } from "react";
import { Share, Text, View } from "react-native";
import { Button, ErrorText, Loadable, Screen, styles as ui } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { toCsv } from "./csv";
import { todayIsoDate } from "./format";
import { Empty, PageHead, Panel, Pill, text } from "./parts";
import { StudentLink } from "./StudentLink";

const load = () => api.studentReports();

/** The report's columns, the same as the website's CSV download. */
export const REPORT_COLUMNS = [
  { header: "Name", value: (row) => row.name },
  { header: "Email", value: (row) => row.email },
  { header: "Class year", value: (row) => row.classYear ?? "" },
  { header: "Submissions", value: (row) => row.submissions },
  { header: "Applications", value: (row) => row.applications },
  { header: "Offers", value: (row) => row.offers },
  { header: "Appointments", value: (row) => row.appointments },
  { header: "Conversations", value: (row) => row.conversations },
  { header: "Resume", value: (row) => (row.resume ? "Yes" : "No") },
];

/** Export: the website's CSV download, handed to the phone's share sheet instead of saved as a file. */
function ExportButton({ rows }) {
  const [error, setError] = useState(null);

  async function exportCsv() {
    setError(null);
    try {
      await Share.share({ message: toCsv(REPORT_COLUMNS, rows), title: `streetcar-students-${todayIsoDate()}.csv` });
    } catch (e) {
      setError(e.message || "Could not open the share sheet.");
    }
  }

  return (
    <View>
      <Button title="Export" variant="secondary" disabled={rows.length === 0} onPress={exportCsv} />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/** "1 offer", "2 offers": the noun is singular only for exactly one. */
function count(n, singular) {
  return `${n} ${n === 1 ? singular : `${singular}s`}`;
}

/** The activity line under a student row, with each noun agreeing with its number. */
export function countLine(r) {
  return [
    count(r.submissions, "submission"),
    count(r.applications, "application"),
    count(r.offers, "offer"),
    count(r.appointments, "appointment"),
    count(r.conversations, "conversation"),
  ].join(" · ");
}

/** Reports: one row per student account and their activity, exportable as CSV. */
export function AdvisorReportsPage() {
  const { data, error, loading, reload } = useLoad(load);
  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <PageHead title="Reports" lede="Every student account and their activity, one row each." />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(rows) => (
          <>
            <ExportButton rows={rows} />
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
                    {countLine(r)}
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
