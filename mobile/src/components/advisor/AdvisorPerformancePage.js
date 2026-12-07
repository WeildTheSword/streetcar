import { View } from "react-native";
import { Loadable, Screen } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { BarRow, Empty, PageHead, Panel, StatTile } from "./parts";
import { addDays, formatDate, todayIsoDate } from "./format";

const load = () => api.performance();

/** Performance: the advisor's appointment numbers and the eight-week trend around today. */
export function AdvisorPerformancePage() {
  const { data, error, loading, reload } = useLoad(load);
  const today = todayIsoDate();
  const isCurrent = (week) => week.weekStart <= today && today <= addDays(week.weekStart, 6);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <PageHead title="Performance" lede="Your advising load and reach, this week and over the last two months." />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(stats) => {
          const weeks = stats.weeks ?? [];
          const max = weeks.reduce((most, week) => Math.max(most, week.appointments), 0);
          return (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                <StatTile label="Appointments" value={stats.appointmentsTotal} hint={`${stats.completed} completed`} />
                <StatTile label="Upcoming" value={stats.upcoming} />
                <StatTile label="This week" value={stats.thisWeek} />
                <StatTile
                  label="Coverage"
                  value={`${stats.coveragePercent}%`}
                  hint={`${stats.studentsSeen} of ${stats.students} students seen`}
                />
              </View>
              <Panel title="Appointments by week" meta="Five weeks back, this week, two ahead">
                {weeks.length === 0 || max === 0 ? (
                  <Empty>No appointments in this window yet.</Empty>
                ) : (
                  weeks.map((week) => (
                    <BarRow
                      key={week.weekStart}
                      label={isCurrent(week) ? `This week · ${formatDate(week.weekStart)}` : `Week of ${formatDate(week.weekStart)}`}
                      value={week.appointments}
                      max={max}
                      highlight={isCurrent(week)}
                    />
                  ))
                )}
              </Panel>
            </>
          );
        }}
      </Loadable>
    </Screen>
  );
}
