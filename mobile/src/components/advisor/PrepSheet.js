import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { AlumniIcon } from "../character/AlumniIcon";
import { Portrait } from "../character/Portrait";
import { TourTarget } from "../dawn/targets";
import { StartHuddleButton } from "../huddle/StartHuddleButton";
import { Pill } from "./parts";
import { applicationStatus } from "./status";
import { todayIsoDate } from "./format";
import { ADVISING_ROOM, clockTime, firstNameOf } from "../../lib/advisingMeeting";
import { colors, type } from "../../theme";

/* The next student's card and prep sheet on Today (A05 to A08, A13, A16),
   ported from frontend/src/components/advisor/PrepSheet.jsx with its strings. */

const live = colors.live;

/* ── reading the student's records ─────────────────────────── */

/** "Nov 4" */
const shortDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "11:30" without the AM or PM, as the lede says it. */
const bareTime = (date) => clockTime(date).replace(/\s*[AP]M$/i, "");

/** The newest profile the student submitted, or null. */
const latestSubmission = (account) =>
  [...(account?.submissions ?? [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] ?? null;

/** The student's session before this one, or null when this is the first. */
function lastSessionBefore(account, appointment) {
  const start = new Date(appointment.startsAt);
  return (
    (account?.appointments ?? [])
      .filter((a) => a.id !== appointment.id && new Date(a.startsAt) < start)
      .sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt))[0] ?? null
  );
}

/** "Last session Nov 4: Resume review", or without the colon when it had no tags. */
const lastSessionLine = (last) =>
  `Last session ${shortDate(last.startsAt)}${last.tags?.length ? `: ${last.tags.join(", ")}` : ""}`;

const STATUS_MOVE = {
  offer: (app) => `${app.company} made an offer`,
  interview: (app) => `${app.company} moved to Interview`,
  rejected: (app) => `${app.company} turned it down`,
};

/**
 * What changed since `since` (an ISO instant, or null for everything), from
 * the student's own records: applications made, applications that moved,
 * alumni who replied and a resume read again.
 */
function changesSince(account, since) {
  const after = (iso) => Boolean(iso) && (!since || new Date(iso) > new Date(since));
  const sinceDay = since ? todayIsoDate(new Date(since)) : null;
  const items = [];
  const apps = account?.applications ?? [];
  const fresh = apps.filter((app) => !sinceDay || (app.appliedOn ?? "") >= sinceDay);
  if (fresh.length > 0) {
    items.push({
      key: "applications",
      icon: "briefcase-outline",
      title: `${fresh.length} new application${fresh.length === 1 ? "" : "s"}`,
      detail: `${fresh.map((app) => app.company).join(", ")}.`,
    });
  }
  for (const app of apps) {
    if (fresh.includes(app) || !STATUS_MOVE[app.status] || !after(app.updatedAt)) continue;
    items.push({ key: `app-${app.id}`, icon: "checkmark", title: STATUS_MOVE[app.status](app), detail: app.roleTitle });
  }
  for (const convo of account?.conversations ?? []) {
    if (convo.status !== "reply") continue;
    items.push({ key: `reply-${convo.name}`, icon: "chatbubble-outline", title: `${convo.name} replied`, detail: convo.snippet });
  }
  if (account?.resume && after(account.resume.updatedAt)) {
    items.push({ key: "resume", icon: "document-text-outline", title: "Updated their resume", detail: account.resume.headline });
  }
  return items;
}

const TONE_DOT = { rose: colors.rose, amber: colors.amber, violet: colors.violet, sky: colors.sky };
const STATUS_CHIP = { reply: "mint", sent: "muted", draft: "amber", warm: "rose" };

const pad = (n) => String(n).padStart(2, "0");

/** "Live 00:18:00": how long the session has run. */
function liveTimer(start, now) {
  const seconds = Math.max(0, Math.floor((now - start.getTime()) / 1000));
  return `Live ${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}

const openRecord = (studentId) => router.push(`/advisor-records/student?id=${studentId}`);

/* ── the cards ─────────────────────────────────────────────── */

function SheetCard({ title, meta, children }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={[type.eyebrow, styles.cardTitle]}>{title}</Text>
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Muted({ children }) {
  return <Text style={styles.mutedLine}>{children}</Text>;
}

/** Open record: the student's whole record, pushed. `primary` is the black one, as on the hero. */
export function OpenRecord({ studentId, primary = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open record"
      onPress={() => openRecord(studentId)}
      style={({ pressed }) => [styles.button, primary ? styles.buttonPrimary : styles.buttonOutline, pressed && styles.pressed]}
    >
      <Ionicons name="document-text-outline" size={18} color={primary ? "#fff" : colors.ink} />
      <Text style={[styles.buttonText, primary && { color: "#fff" }]}>Open record</Text>
    </Pressable>
  );
}

/**
 * The card for whoever is next (A05): NEXT UP with their place in the day, then
 * their major, year and time, name, goal, the agenda and the last session, and
 * Read the brief, which scrolls to the prep sheet. Dawn's first step rings it.
 */
export function NextUpCard({ appointment, account, position, total, onReadBrief }) {
  const start = new Date(appointment.startsAt);
  const latest = latestSubmission(account);
  const last = lastSessionBefore(account, appointment);
  const line = [latest?.major, account?.classYear, clockTime(start)].filter(Boolean).join(" · ");

  return (
    <TourTarget name="next-up">
      <View testID="next-up" style={{ gap: 8 }}>
        <View style={styles.cardHead}>
          <Text style={[type.eyebrow, styles.cardTitle]}>Next up</Text>
          <Text style={styles.meta}>
            {position} of {total} today
          </Text>
        </View>
        <View style={styles.card}>
          <View style={styles.row}>
            <Portrait character={appointment.character ?? null} name={appointment.studentName} size={52} testID="next-up-portrait" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.small}>{line}</Text>
              <Text style={styles.bigName}>{appointment.studentName}</Text>
            </View>
          </View>
          <Text style={[styles.small, { marginTop: 14 }]}>Goal</Text>
          <Text style={styles.goal}>{latest?.careerGoal ?? "No goal on file yet."}</Text>
          {appointment.tags?.length > 0 ? (
            <>
              <Text style={[styles.small, { marginTop: 12 }]}>On the agenda</Text>
              <View style={styles.chips}>
                {appointment.tags.map((tag) => (
                  <Pill key={tag}>{tag}</Pill>
                ))}
              </View>
            </>
          ) : null}
          <View style={[styles.row, { marginTop: 14, justifyContent: "space-between" }]}>
            <Text style={[styles.small, { flex: 1 }]}>{last ? lastSessionLine(last) : "First session"}</Text>
            <Pressable accessibilityRole="link" onPress={onReadBrief} hitSlop={10} style={styles.link}>
              <Text style={styles.linkText}>Read the brief</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </TourTarget>
  );
}

/**
 * The prep sheet for the meeting up next (A06 to A08), built only from that
 * student's records (`account`, GET /advisor/students/{id}): 1 the agenda,
 * 2 what changed since the last session, 3 what is on their mind, 4 their goal,
 * 5 the alumni they are talking to and 6 their applications, stacked in that
 * order. `live` turns it into the sheet for the meeting under way (A13): NOW,
 * a live timer, and no Start huddle. `now` is in ms.
 */
export function PrepSheet({ appointment, account, live: underWay = false, now, onStarted, onAllSessions, error }) {
  const start = new Date(appointment.startsAt);
  const first = firstNameOf(appointment.studentName);
  const name = appointment.studentName.toUpperCase();
  const minutes = Math.max(0, Math.ceil((start.getTime() - now) / 60_000));
  let startsIn = `Starts in ${minutes} min`;
  if (minutes === 0) startsIn = `Started at ${clockTime(start)}`;
  else if (minutes >= 60) startsIn = `Starts in ${Math.floor(minutes / 60)} h ${minutes % 60} min`;

  const latest = latestSubmission(account);
  const last = lastSessionBefore(account, appointment);
  const changes = changesSince(account, last?.startsAt ?? null);
  const concerns = account?.concerns ?? [];
  const conversations = account?.conversations ?? [];
  const applications = account?.applications ?? [];

  return (
    <View testID="prep-sheet" accessibilityLabel="Prep sheet" style={{ gap: 12 }}>
      <View style={styles.head}>
        <View style={styles.headTop}>
          <View style={styles.ring}>
            <Portrait character={appointment.character ?? null} name={appointment.studentName} size={64} testID="prep-portrait" />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <View style={[styles.row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
              <Text style={[type.eyebrow, styles.headEyebrow]}>{underWay ? "In session now · Prep sheet" : "Up next · Prep sheet"}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{underWay ? "In session" : "Next"}</Text>
              </View>
            </View>
            <Text accessibilityRole="header" style={styles.heading}>
              {`${underWay ? "NOW" : "UP NEXT"}: ${name}, ${clockTime(start)}`}
            </Text>
          </View>
        </View>
        <Text style={styles.lede}>{`What to know before your ${bareTime(start)} with ${first}.`}</Text>
        <View style={styles.fact}>
          <Ionicons name="business-outline" size={16} color={live.ink} />
          <Text style={styles.factText}>{ADVISING_ROOM}</Text>
        </View>
        <View style={styles.fact}>
          <Ionicons name="time-outline" size={16} color={live.ink} />
          <Text style={styles.factText}>{underWay ? liveTimer(start, now) : startsIn}</Text>
        </View>
        <View style={styles.actions}>
          {underWay ? null : (
            <View style={{ flex: 1 }}>
              <StartHuddleButton userId={appointment.studentId} onStarted={onStarted} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <OpenRecord studentId={appointment.studentId} />
          </View>
        </View>
      </View>

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {!account && !error ? <Muted>{`Loading ${first}'s record…`}</Muted> : null}

      {account ? (
        <>
          <SheetCard title="1. On the agenda" meta="This session">
            {appointment.tags?.length > 0 ? (
              <View style={styles.chips}>
                {appointment.tags.map((tag) => (
                  <View key={tag} style={styles.agendaTag}>
                    <Text style={styles.agendaText}>{tag}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Muted>Nothing on the agenda yet.</Muted>
            )}
            <View style={styles.lastSession}>
              <View style={styles.row}>
                <Ionicons name="calendar-outline" size={15} color={colors.muted} />
                <Text style={[styles.sub, { flex: 1 }]}>{last ? lastSessionLine(last) : `First session with ${first}.`}</Text>
              </View>
              {last?.notes ? <Text style={styles.notes}>{last.notes}</Text> : null}
              <Pressable accessibilityRole="link" onPress={onAllSessions} hitSlop={10} style={[styles.link, { alignSelf: "flex-end" }]}>
                <Text style={styles.linkText}>All sessions</Text>
              </Pressable>
            </View>
          </SheetCard>

          <SheetCard title="2. Since your last session" meta={last ? `Since ${shortDate(last.startsAt)}` : "First session"}>
            {changes.length === 0 ? (
              <Muted>{last ? "Nothing new since your last session." : "Nothing new yet."}</Muted>
            ) : (
              <View style={{ gap: 14 }}>
                {changes.map(({ key, icon, title, detail }) => (
                  <View key={key} style={[styles.row, { alignItems: "flex-start" }]}>
                    <View style={styles.iconBox}>
                      <Ionicons name={icon} size={17} color={colors.ink2} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.itemTitle}>{title}</Text>
                      {detail ? <Text style={styles.sub}>{detail}</Text> : null}
                    </View>
                  </View>
                ))}
              </View>
            )}
          </SheetCard>

          <SheetCard title="3. On their mind" meta={concerns.length > 0 ? "In their own words" : "Nothing shared yet"}>
            <TourTarget name="concerns">
              {concerns.length === 0 ? (
                <View style={styles.dashed}>
                  <Muted>
                    {`${first} has not shared anything on their mind yet. This fills in when they say or type their concerns on My Path.`}
                  </Muted>
                </View>
              ) : (
                <View style={{ gap: 12 }}>
                  {concerns.map((concern) => (
                    <View key={concern.title} style={[styles.row, { alignItems: "flex-start" }]}>
                      <View
                        testID={`tone-dot-${concern.title}`}
                        style={[styles.dot, { backgroundColor: TONE_DOT[concern.tone] ?? colors.muted2 }]}
                      />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.itemTitle}>{concern.title}</Text>
                        <Text style={styles.sub}>{concern.detail}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </TourTarget>
          </SheetCard>

          <SheetCard title="4. Goal and fit">
            {latest?.careerGoal ? (
              <>
                <Text style={styles.small}>Goal</Text>
                <Text style={styles.goalBig}>{latest.careerGoal}</Text>
                <Text style={[styles.sub, { marginTop: 8, color: colors.ink2 }]}>
                  {[latest.major, latest.gpa != null ? `GPA ${latest.gpa}` : null].filter(Boolean).join(" · ")}
                </Text>
                <Text style={[styles.small, { marginTop: 4 }]}>{`From the profile ${first} submitted ${shortDate(latest.createdAt)}.`}</Text>
              </>
            ) : (
              <Muted>No goal on file yet.</Muted>
            )}
          </SheetCard>

          <SheetCard
            title="5. Talking to"
            meta={conversations.length > 0 ? `${conversations.length} ${conversations.length === 1 ? "alum" : "alumni"}` : undefined}
          >
            {conversations.length === 0 ? (
              <Muted>No alumni conversations yet.</Muted>
            ) : (
              conversations.map((convo, i) => (
                <View key={convo.name} style={[styles.row, styles.listRow, i > 0 && styles.divided]}>
                  <AlumniIcon name={convo.name} character={convo.character} size={40} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={styles.itemTitle}>
                      {convo.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.sub}>
                      {convo.role}
                    </Text>
                  </View>
                  <Pill tone={STATUS_CHIP[convo.status] ?? "muted"}>{convo.statusLabel}</Pill>
                </View>
              ))
            )}
          </SheetCard>

          <SheetCard title="6. Applications" meta={applications.length > 0 ? `${applications.length} tracked` : undefined}>
            {applications.length === 0 ? (
              <Muted>No applications tracked yet.</Muted>
            ) : (
              <>
                {applications.slice(0, 4).map((app, i) => {
                  const status = applicationStatus(app.status);
                  return (
                    <View key={app.id} style={[styles.row, styles.listRow, i > 0 && styles.divided, { justifyContent: "space-between" }]}>
                      <Text numberOfLines={1} style={[styles.itemTitle, { flex: 1 }]}>
                        {app.company}
                      </Text>
                      <Pill tone={status.tone}>{status.label}</Pill>
                    </View>
                  );
                })}
                {applications.length > 4 ? (
                  <Text style={[styles.small, { marginTop: 10 }]}>{`${applications.length - 4} more on the record.`}</Text>
                ) : null}
              </>
            )}
          </SheetCard>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  card: { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1, borderRadius: 16, padding: 18 },
  cardHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 10 },
  cardTitle: { color: colors.ink2, marginBottom: 0, flexShrink: 1 },
  meta: { fontSize: 13, color: colors.muted2 },
  small: { fontSize: 13, color: colors.muted },
  bigName: { fontSize: 24, fontWeight: "800", letterSpacing: -0.5, color: colors.ink },
  goal: { fontSize: 16, fontWeight: "600", color: colors.ink, marginTop: 2 },
  goalBig: { fontSize: 19, lineHeight: 24, fontWeight: "600", color: colors.ink, marginTop: 2 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  link: { minHeight: 44, justifyContent: "center" },
  linkText: { fontSize: 15, fontWeight: "700", color: colors.burgundy },
  head: { gap: 10, padding: 18, borderRadius: 24, borderWidth: 1, borderColor: live.line, backgroundColor: live.wash },
  headTop: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  ring: { borderRadius: 40, borderWidth: 2, borderColor: live.deep, padding: 2, backgroundColor: "#fff" },
  headEyebrow: { color: "#3f6b55", marginBottom: 0, flexShrink: 1 },
  badge: { borderRadius: 8, backgroundColor: live.deep, paddingHorizontal: 9, paddingVertical: 3 },
  badgeText: { fontSize: 12.5, fontWeight: "700", color: "#fff" },
  heading: { fontSize: 28, lineHeight: 29, fontWeight: "900", letterSpacing: -1, color: "#13261d" },
  lede: { fontSize: 15, lineHeight: 21, color: live.text },
  fact: { flexDirection: "row", alignItems: "center", gap: 8 },
  factText: { fontSize: 15, color: live.ink },
  actions: { flexDirection: "row", gap: 10, marginTop: 4 },
  button: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  buttonOutline: { borderWidth: 1, borderColor: colors.hairlineStrong, backgroundColor: colors.surface },
  buttonPrimary: { backgroundColor: colors.ink },
  buttonText: { fontSize: 15, fontWeight: "600", color: colors.ink },
  pressed: { transform: [{ scale: 0.98 }] },
  error: { fontSize: 13.5, color: colors.rose },
  mutedLine: { fontSize: 14, lineHeight: 20, color: colors.muted },
  agendaTag: { borderRadius: 12, borderWidth: 1, borderColor: live.line, backgroundColor: "#eef7f0", paddingHorizontal: 14, paddingVertical: 7 },
  agendaText: { fontSize: 16, fontWeight: "600", color: live.ink },
  lastSession: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.hairline, gap: 4 },
  notes: { fontSize: 13, color: colors.muted, paddingLeft: 27 },
  sub: { fontSize: 13.5, lineHeight: 19, color: colors.muted },
  itemTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: "#f7f6f3",
    alignItems: "center",
    justifyContent: "center",
  },
  dashed: { borderRadius: 10, borderWidth: 1, borderStyle: "dashed", borderColor: colors.hairlineStrong, padding: 14 },
  dot: { width: 9, height: 9, borderRadius: 5, marginTop: 6 },
  listRow: { paddingVertical: 10 },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
});
