import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Body, Card, Eyebrow, Loadable, Screen, styles as ui } from "../../components/ui";
import { Pill, StudentPageHeader, formatDateTime } from "../../components/student/StudentPage";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colors } from "../../theme";

const time = (a) => new Date(a.startsAt).getTime();

/** Splits at the moment the list arrived: upcoming soonest first, past most recent first. */
function split(list) {
  const now = Date.now();
  return {
    upcoming: list.filter((a) => time(a) >= now).sort((a, b) => time(a) - time(b)),
    past: list.filter((a) => time(a) < now).sort((a, b) => time(b) - time(a)),
  };
}

function AppointmentList({ appointments, empty }) {
  if (appointments.length === 0) return <Body muted>{empty}</Body>;
  return appointments.map((a, i) => (
    <View key={a.id}>
      {i > 0 && <View style={ui.divider} />}
      <Text style={styles.name}>{a.withName}</Text>
      <Text style={styles.sub}>{formatDateTime(a.startsAt)}</Text>
      {a.tags?.length > 0 && (
        <View style={styles.tags}>
          {a.tags.map((t) => (
            <Pill key={t}>{t}</Pill>
          ))}
        </View>
      )}
    </View>
  ));
}

/** Appointments: the student's advising sessions, upcoming and past. */
export default function StudentAppointments() {
  const load = useCallback(async () => split((await api.myAppointments()) ?? []), []);
  const { data, error, loading, reload } = useLoad(load);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <StudentPageHeader title="Appointments" lede="Your advising sessions: what is coming up, and what you have had." />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {({ upcoming, past }) => (
          <>
            <Card>
              <Eyebrow>Upcoming · {upcoming.length} booked</Eyebrow>
              <AppointmentList
                appointments={upcoming}
                empty="Nothing booked. Your advisor schedules sessions from their console."
              />
            </Card>
            <Card>
              <Eyebrow>Past · {past.length} sessions</Eyebrow>
              <AppointmentList appointments={past} empty="No past sessions yet." />
            </Card>
          </>
        )}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
});
