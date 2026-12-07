import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Effect } from "../../components/Effect";
import { Body, Card, Eyebrow, Loadable, Screen, Title, styles as ui } from "../../components/ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { useSession } from "../../lib/session";
import { useCharacter } from "../../lib/useCharacter";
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

/* the insight and record pages the console opens, in the advisor-records stack */
const LINKS = [
  { href: "/advisor-records/trends", title: "Hiring trends", detail: "Where students apply and alumni work" },
  { href: "/advisor-records/performance", title: "Performance", detail: "Your advising load and reach" },
  { href: "/advisor-records/outcomes", title: "Outcomes", detail: "How applications are converting" },
  { href: "/advisor-records/reports", title: "Reports", detail: "Every student and their activity" },
  { href: "/advisor-records/alumni", title: "Alumni database", detail: "Alumni accounts, searchable" },
  { href: "/advisor-records/logs", title: "Logs", detail: "Recent activity across Streetcar" },
];

/** The advisor console: today's pre-brief, schedule, updates and alumni radar. */
export default function AdvisorConsole() {
  const { session } = useSession();
  const load = useCallback(() => api.advisorDashboard(session.profileId), [session.profileId]);
  const { data, error, loading, reload } = useLoad(load);
  const [character] = useCharacter();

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

            {d.nextStudent && d.nextAppointment && (
              <Effect delay={STAGGER_MS}>
              <Card>
                <Eyebrow>Pre-brief · {d.nextAppointment.time}</Eyebrow>
                <Title>{d.nextStudent.name}</Title>
                <Body muted>
                  {d.nextStudent.year} · {d.nextStudent.major} · GPA {d.nextStudent.gpa}
                </Body>
                <View style={ui.divider} />
                <View style={ui.row}>
                  <Text style={[styles.itemTitle, { flex: 1 }]}>{d.nextStudent.targetRole}</Text>
                  <Text style={styles.match}>{d.nextStudent.matchPercent}% match</Text>
                </View>
                <Body muted style={{ marginTop: 6, fontSize: 13 }}>{d.nextStudent.matchBasis}</Body>
                {d.nextStudent.concerns?.length > 0 && (
                  <>
                    <Eyebrow style={{ marginTop: 12 }}>Concerns</Eyebrow>
                    {d.nextStudent.concerns.map((c) => (
                      <View key={c.title} style={{ paddingVertical: 4 }}>
                        <Text style={styles.itemTitle}>{c.title}</Text>
                        <Body muted style={{ fontSize: 13 }}>{c.detail}</Body>
                      </View>
                    ))}
                  </>
                )}
              </Card>
              </Effect>
            )}

            {d.nextStudent?.conversations?.length > 0 && (
              <Effect delay={STAGGER_MS}>
                <Card>
                  <Eyebrow>{d.nextStudent.name.split(" ")[0]} is talking to</Eyebrow>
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

            {d.nextStudent?.firms?.[0] && (
              <Effect delay={STAGGER_MS}>
                <Card>
                  <Eyebrow>{d.nextStudent.name.split(" ")[0]}&apos;s top firm pick</Eyebrow>
                  <View style={ui.row}>
                    <Text style={[styles.itemTitle, { flex: 1 }]}>{d.nextStudent.firms[0].name}</Text>
                    <Text style={styles.match}>{d.nextStudent.matchPercent}% fit</Text>
                  </View>
                </Card>
              </Effect>
            )}

            {d.nextStudent?.strategies?.length > 0 && (
              <Effect delay={STAGGER_MS}>
                <Card>
                  <Eyebrow>Strategies for {d.nextStudent.name.split(" ")[0]}</Eyebrow>
                  {d.nextStudent.strategies.map((st) => (
                    <View key={st.number} style={[ui.row, { paddingVertical: 4, alignItems: "flex-start" }]}>
                      <Text style={styles.meta}>{st.number}</Text>
                      <Text style={[styles.itemTitle, { flex: 1 }]}>{st.text}</Text>
                    </View>
                  ))}
                </Card>
              </Effect>
            )}

            <Effect delay={2 * STAGGER_MS}>
            <Card>
              <Eyebrow>Today&apos;s schedule</Eyebrow>
              {d.schedule.map((a, i) => (
                <View key={a.id}>
                  {i > 0 && <View style={ui.divider} />}
                  <View style={ui.row}>
                    <Avatar initials={a.initials} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{a.studentName}</Text>
                      <Body muted style={{ fontSize: 13 }}>
                        {a.year} · {a.track}
                      </Body>
                    </View>
                    <Text style={styles.time}>{a.time}</Text>
                  </View>
                </View>
              ))}
            </Card>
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
              <Card>
                <Eyebrow>Alumni radar</Eyebrow>
                {d.alumniRadar.map((r) => (
                  <View key={r.name} style={[ui.row, { paddingVertical: 6 }]}>
                    <Avatar initials={r.initials} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{r.name}</Text>
                      <Body muted style={{ fontSize: 13 }}>
                        {r.newRole} · {r.city}
                      </Body>
                    </View>
                    <Text style={styles.meta}>{r.matchLabel}</Text>
                  </View>
                ))}
              </Card>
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
  match: { fontSize: 14, fontWeight: "700", color: colors.green },
  time: { fontSize: 13, fontWeight: "600", color: colors.burgundy },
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
