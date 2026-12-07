import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Body, Button, Card, ErrorText, Eyebrow, Field, Loadable, Screen, Title, styles as ui } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { useNow } from "../../lib/useNow";
import { useSession } from "../../lib/session";
import { isOver, sameDay, startOf } from "../../lib/countdown";
import { syncAppointmentReminders } from "../../lib/appointmentReminders";
import { colors } from "../../theme";
import { Countdown, Empty, Initials, Panel, Pill, text } from "./parts";
import { formatDateTime, localToIso } from "./format";

const byStart = (a, b) => new Date(a.startsAt) - new Date(b.startsAt);

/** One student to choose, as a chip. */
function StudentChip({ student, chosen, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      accessibilityLabel={`Student ${student.name}`}
      onPress={onPress}
      style={[styles.chip, chosen && styles.chipOn]}
    >
      <Text style={[styles.chipText, chosen && { color: "#fff" }]}>{student.name}</Text>
    </Pressable>
  );
}

function BookingForm({ students, onBooked }) {
  const [studentId, setStudentId] = useState(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [tags, setTags] = useState("");
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function book() {
    setFormError(null);
    const iso = localToIso(date, time);
    if (!studentId || !iso) {
      setFormError("Choose a student, a date as YYYY-MM-DD and a time as HH:MM (24 hour).");
      return;
    }
    setSaving(true);
    try {
      await api.createAppointment({ studentId, startsAt: iso, tags });
      onBooked();
      setStudentId(null);
      setDate("");
      setTime("");
      setTags("");
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <Eyebrow>Book a session</Eyebrow>
      <Text style={ui.label}>Student</Text>
      <View style={styles.chips}>
        {students.map((s) => (
          <StudentChip key={s.id} student={s} chosen={studentId === s.id} onPress={() => setStudentId(s.id)} />
        ))}
      </View>
      <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="2026-11-17" autoCapitalize="none" keyboardType="numbers-and-punctuation" />
      <Field label="Time (24 hour, HH:MM)" value={time} onChangeText={setTime} placeholder="14:30" autoCapitalize="none" keyboardType="numbers-and-punctuation" />
      <Field label="Tags" value={tags} onChangeText={setTags} placeholder="First session, Resume review" />
      <ErrorText>{formError}</ErrorText>
      <Button title="Book appointment" busy={saving} onPress={book} style={{ marginTop: 8 }} />
    </Card>
  );
}

/** The countdown beside a session that is today and not over yet; nothing for any other. */
function TodayCountdown({ appointment, now }) {
  const start = startOf(appointment, now);
  if (!start || !sameDay(start, now) || isOver(start, now)) return null;
  return <Countdown start={start} now={now} testID={`countdown-${appointment.id}`} />;
}

function Booked({ appointments, onChanged }) {
  const now = new Date(useNow());
  const [confirmingId, setConfirmingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  async function cancel(id) {
    setError(null);
    setBusyId(id);
    try {
      await api.cancelAppointment(id);
      onChanged();
      setConfirmingId(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Panel title="Booked" meta={`${appointments.length} sessions`}>
      <ErrorText>{error}</ErrorText>
      {appointments.length === 0 && <Empty>No appointments booked.</Empty>}
      {appointments.map((a, i) => (
        <View key={a.id}>
          {i > 0 && <View style={ui.divider} />}
          <View style={ui.row}>
            <Initials>{a.initials}</Initials>
            <View style={{ flex: 1 }}>
              <Text style={text.itemTitle}>{a.studentName}</Text>
              <View style={[ui.row, { gap: 8 }]}>
                <Text style={text.sub}>{formatDateTime(a.startsAt)}</Text>
                <TodayCountdown appointment={a} now={now} />
              </View>
              {a.tags.length > 0 && (
                <View style={styles.chips}>
                  {a.tags.map((t) => (
                    <Pill key={t}>{t}</Pill>
                  ))}
                </View>
              )}
            </View>
          </View>
          <View style={[ui.row, { marginTop: 8 }]}>
            {confirmingId === a.id ? (
              <>
                <Button
                  title={busyId === a.id ? "Cancelling" : "Confirm cancel"}
                  variant="danger"
                  disabled={busyId === a.id}
                  onPress={() => cancel(a.id)}
                  style={styles.small}
                />
                <Button title="Keep" variant="secondary" onPress={() => setConfirmingId(null)} style={styles.small} />
              </>
            ) : (
              <Button title="Cancel" variant="secondary" onPress={() => setConfirmingId(a.id)} style={styles.small} />
            )}
          </View>
        </View>
      ))}
    </Panel>
  );
}

const load = () => Promise.all([api.advisorAppointments(), api.advisorStudents()]);

/**
 * Appointments: the advisor's bookings, a form to book a student, and cancel on each row.
 * Opened with `book=1` (the console's New appointment), the form comes first.
 */
export function AdvisorAppointmentsPage() {
  const { data, error, loading, reload } = useLoad(load);
  const { session } = useSession();
  const { book } = useLocalSearchParams();
  const formFirst = book === "1";

  /* every load (a booking or a cancel reloads) brings today's reminders up to date */
  const appointments = data?.[0];
  useEffect(() => {
    if (appointments) syncAppointmentReminders(appointments, { role: session?.role }).catch(() => {});
  }, [appointments, session?.role]);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <View>
        <Title>Appointments</Title>
        <Body muted>Your advising sessions, soonest first.</Body>
      </View>
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {([appointments, students]) => (
          <>
            {formFirst && <BookingForm students={students} onBooked={reload} />}
            <Booked appointments={[...appointments].sort(byStart)} onChanged={reload} />
            {!formFirst && <BookingForm students={students} onBooked={reload} />}
          </>
        )}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4, marginBottom: 12 },
  chip: { borderWidth: 1, borderColor: colors.hairlineStrong, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, color: colors.ink },
  small: { minHeight: 36, paddingVertical: 6, paddingHorizontal: 14 },
});
