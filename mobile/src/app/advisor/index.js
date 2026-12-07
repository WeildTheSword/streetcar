import { useCallback, useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Effect } from "../../components/Effect";
import { AlumniRadar, Concerns, PreBrief, Strategies, TodaySchedule, TopFirm } from "../../components/advisor/ConsoleCards";
import { Body, Card, Eyebrow, Loadable, Screen, styles as ui } from "../../components/ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { useSession } from "../../lib/session";
import { useCharacter } from "../../lib/useCharacter";
import { syncAppointmentReminders } from "../../lib/appointmentReminders";
import { CharacterFigure } from "../../components/character/CharacterFigure";
import { colors } from "../../theme";

/* the console's sections come in one after another, this far apart */
const STAGGER_MS = 90;

function Avatar({ initials }) {
  return (
    <View style={styles.avatar}>
      <Text style={styles.avatarText}>{initials}</Text>
    </View>
  );
}

const firstNameOf = (student) => student.name.split(" ")[0];

/* the insight and record pages the console opens, in the advisor-records stack */
const LINKS = [
  { href: "/advisor-records/trends", title: "Hiring trends", detail: "Where students apply and alumni work" },
  { href: "/advisor-records/performance", title: "Performance", detail: "Your advising load and reach" },
  { href: "/advisor-records/outcomes", title: "Outcomes", detail: "How applications are converting" },
  { href: "/advisor-records/reports", title: "Reports", detail: "Every student and their activity" },
  { href: "/advisor-records/alumni", title: "Alumni database", detail: "Alumni accounts, searchable" },
  { href: "/advisor-records/logs", title: "Logs", detail: "Recent activity across Streetcar" },
];

/** The advisor console: today's pre-brief, the next student's snapshot, schedule, updates and alumni radar. */
export default function AdvisorConsole() {
  const { session } = useSession();
  const load = useCallback(() => api.advisorDashboard(session.profileId), [session.profileId]);
  const { data, error, loading, reload } = useLoad(load);
  const [character] = useCharacter();

  /* each load of today's schedule sets a phone reminder 10 minutes before every session still to come */
  const schedule = data?.schedule;
  useEffect(() => {
    if (schedule) syncAppointmentReminders(schedule, { role: session.role }).catch(() => {});
  }, [schedule, session.role]);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(d) => (
          <>
            {/* their character beside their name, once it has loaded */}
            {character && (
              <Effect>
                <View style={ui.row}>
                  <View style={styles.me}>
                    <CharacterFigure testID="console-character" peepId={character.peepId} skin={character.skin} clothes={character.clothes} size={44} />
                  </View>
                  <Body muted>{session.displayName}</Body>
                </View>
              </Effect>
            )}
            <Effect>
              <View style={[ui.row, { gap: 10 }]}>
                <Stat label="Students" value={d.advisor.studentCount} />
                <Stat label="Appointments" value={d.advisor.appointmentCount} />
              </View>
            </Effect>

            {d.nextStudent && (
              <Effect delay={STAGGER_MS}>
                <PreBrief student={d.nextStudent} appointment={d.nextAppointment} />
              </Effect>
            )}

            {d.nextStudent?.conversations?.length > 0 && (
              <Effect delay={STAGGER_MS}>
                <Card>
                  <Eyebrow>{firstNameOf(d.nextStudent)} is talking to</Eyebrow>
                  {d.nextStudent.conversations.map((c) => (
                    <View key={c.name} style={[ui.row, { paddingVertical: 6 }]}>
                      <Avatar initials={c.initials} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>{c.name}</Text>
                        <Body muted style={{ fontSize: 13 }}>{c.role}</Body>
                      </View>
                      <Text style={styles.meta}>{c.statusLabel}</Text>
                    </View>
                  ))}
                </Card>
              </Effect>
            )}

            {d.nextStudent?.concerns?.length > 0 && (
              <Effect delay={STAGGER_MS}>
                <Concerns firstName={firstNameOf(d.nextStudent)} concerns={d.nextStudent.concerns} />
              </Effect>
            )}

            {d.nextStudent?.firms?.[0] && (
              <Effect delay={STAGGER_MS}>
                <TopFirm
                  firstName={firstNameOf(d.nextStudent)}
                  firm={d.nextStudent.firms[0]}
                  matchPercent={d.nextStudent.matchPercent}
                />
              </Effect>
            )}

            {d.nextStudent?.strategies?.length > 0 && (
              <Effect delay={STAGGER_MS}>
                <Strategies firstName={firstNameOf(d.nextStudent)} strategies={d.nextStudent.strategies} />
              </Effect>
            )}

            <Effect delay={2 * STAGGER_MS}>
              <TodaySchedule schedule={d.schedule ?? []} nextStudentId={d.nextAppointment?.studentId} />
            </Effect>

            {d.updates?.length > 0 && (
              <Effect delay={3 * STAGGER_MS}>
              <Card>
                <Eyebrow>Updates</Eyebrow>
                {d.updates.map((u) => (
                  <View key={u.title} style={{ paddingVertical: 6 }}>
                    <Text style={styles.itemTitle}>{u.title}</Text>
                    <Body muted style={{ fontSize: 13 }}>{u.detail}</Body>
                    <Text style={styles.meta}>{u.time}</Text>
                  </View>
                ))}
              </Card>
              </Effect>
            )}

            <Effect delay={3 * STAGGER_MS}>
              <Card>
                <Eyebrow>Insights and records</Eyebrow>
                {LINKS.map((l, i) => (
                  <View key={l.href}>
                    {i > 0 && <View style={ui.divider} />}
                    <Pressable accessibilityRole="link" accessibilityLabel={l.title} onPress={() => router.push(l.href)}>
                      <Text style={styles.itemTitle}>{l.title}</Text>
                      <Body muted style={{ fontSize: 13 }}>{l.detail}</Body>
                    </Pressable>
                  </View>
                ))}
              </Card>
            </Effect>

            {d.alumniRadar?.length > 0 && (
              <Effect delay={4 * STAGGER_MS}>
                <AlumniRadar rows={d.alumniRadar} />
              </Effect>
            )}
          </>
        )}
      </Loadable>
    </Screen>
  );
}

function Stat({ label, value }) {
  return (
    <Card style={{ flex: 1 }}>
      <Eyebrow>{label}</Eyebrow>
      <Text style={styles.stat}>{value}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  /* a round frame for the character, cut at the waist */
  me: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#efece6", alignItems: "center", justifyContent: "flex-end", overflow: "hidden" },
  stat: { fontSize: 28, fontWeight: "700", color: colors.ink },
  itemTitle: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  meta: { fontSize: 11.5, color: colors.muted2, marginTop: 2 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#d7d2c8",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 12, fontWeight: "700", color: "#3d3a35" },
});
