import { memo, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";
import { AlumniIcon } from "../character/AlumniIcon";
import { CharacterFigure } from "../character/CharacterFigure";
import { Card, Loadable, styles as ui } from "../ui";
import { api } from "../../lib/api";
import { listTime } from "../../lib/chatTime";
import { useSession } from "../../lib/session";
import { useChat } from "../../lib/useChat";
import { useLoad } from "../../lib/useLoad";
import { colors } from "../../theme";
import { IntroduceSheet } from "./IntroduceSheet";

/* ══ AlumniCenter ════════════════════════════════════════
   The web's AlumniCenter (frontend/src/components/chat/AlumniCenter.jsx,
   variant "page") as Messages > Alumni on the phone (S39 to S41, A41 to A43).
   A student sees Your alumni conversations, then New to you; an advisor sees
   their alumni conversations, Recent role changes (the dashboard's alumni
   radar) and every alum with Introduce a student. */

const GREEN = "#2f5d4b";
const DEEP = "#1f3d31";
const LEAF = "#3f8a63";
const SUB = "#5b6660";
const BAND = "#e4f1e8";
const SHIRTS = ["#b9e0c6", "#a7d6b8", "#c7e8d2", "#9fd0b0"];
const GROUP_PEEPS = [
  { peepId: 13, skin: "#e3b394" },
  { peepId: 71, skin: "#926349" },
  { peepId: 1, skin: "#f1cdb3" },
  { peepId: 48, skin: "#cf9a7a" },
];
const TONES = {
  sky: { bg: "#e0f2fe", fg: "#0369a1" },
  amber: { bg: "#fef3c7", fg: "#b45309" },
  mint: { bg: "#d1fae5", fg: "#047857" },
  muted: { bg: "#eceae5", fg: colors.muted },
};
const STATUS_TONE = { reply: "mint", sent: "sky", draft: "muted", warm: "amber" };

/** "Anna Chen '22", or the name alone when the class year is missing. */
const withClass = (alum) => (alum.gradYear ? `${alum.name} '${String(alum.gradYear).slice(-2)}` : alum.name);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Whether an alum matches what was typed: name, job, firm, school or city, in any case. */
function matches(alum, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [alum.name, alum.currentRole, alum.school, alum.city].some((field) =>
    String(field ?? "").toLowerCase().includes(needle),
  );
}

/* the web's magnolia-corner.svg (frontend/src/assets/alumni), drawn with react-native-svg */
const LEAVES = [
  [-86, 217, "#9cc9aa"],
  [-78, 193, "#7aae8e"],
  [-67, 234, "#4f8a68"],
  [-55, 180, "#9cc9aa"],
  [-45, 175, "#4f8a68"],
  [-38, 227, "#4f8a68"],
  [-28, 191, "#5f9b78"],
  [-19, 184, "#5f9b78"],
  [-5, 178, "#4f8a68"],
];
const leaf = (l) => `M0 0 C ${l * 0.35} ${-l * 0.28}, ${l * 0.75} ${-l * 0.22}, ${l} 0 C ${l * 0.75} ${l * 0.22}, ${l * 0.35} ${l * 0.28}, 0 0 Z`;

export function MagnoliaCorner({ size, flip }) {
  return (
    <View testID="magnolia-corner" style={[styles.corner, flip ? styles.cornerRight : styles.cornerLeft, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 340 340" style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
        {LEAVES.map(([angle, length, fill]) => (
          <G key={angle} transform={`translate(0 340) rotate(${angle})`}>
            <Path d={leaf(length)} fill={fill} />
            <Path d={`M4 0 L ${length * 0.92} 0`} stroke="#e8f2eb" strokeWidth={2} opacity={0.7} />
          </G>
        ))}
        {[0, 60, 120, 180, 240, 300].map((turn) => (
          <Ellipse key={turn} cx={120} cy={191.4} rx={19.76} ry={32.24} fill="#fbfaf5" stroke="#dfe7e1" strokeWidth={2} transform={`rotate(${turn} 120 220)`} />
        ))}
        <Circle cx={120} cy={220} r={11.44} fill="#e9d9a8" />
      </Svg>
    </View>
  );
}

/** The magnolias and four alumni in pastel green standing on the list. Decorative, so never redrawn as you type. */
const AlumniArt = memo(function AlumniArt({ count }) {
  const people = GROUP_PEEPS.slice(0, count);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.art}>
      <MagnoliaCorner size={150} />
      <MagnoliaCorner size={150} flip />
      <View style={styles.group}>
        {people.map((character, index) => (
          <View key={character.peepId} style={[index > 0 && styles.groupGap, index >= people.length / 2 && styles.flip]}>
            <CharacterFigure
              testID="alumni-group-figure"
              peepId={character.peepId}
              skin={character.skin}
              clothes={SHIRTS[index % SHIRTS.length]}
              size={index % 2 === 0 ? 112 : 104}
            />
          </View>
        ))}
      </View>
    </View>
  );
});

function Pill({ tone = "muted", children }) {
  const t = TONES[tone] ?? TONES.muted;
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Text style={[styles.pillText, { color: t.fg }]}>{children}</Text>
    </View>
  );
}

/** A green pill under a row, as the advisor's extras draw them. */
function GreenPill({ muted = false, children }) {
  return (
    <View style={[styles.green, muted && styles.greenMuted]}>
      <Ionicons name="people-outline" size={14} color={muted ? colors.muted : GREEN} />
      <Text style={[styles.greenText, muted && { color: colors.muted }]}>{children}</Text>
    </View>
  );
}

/** Message: opens (or creates) the thread with the alum and shows it. */
function MessageAlum({ alum }) {
  const { openChat } = useChat();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      const chat = await openChat({ alumnusId: alum.id });
      setBusy(false);
      router.push(`/messages/${chat.id}`);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <View style={styles.messageWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Message"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={open}
        style={({ pressed }) => [styles.message, (pressed || busy) && styles.pressed]}
      >
        <Ionicons name="chatbox-outline" size={18} color={colors.ink} />
        <Text style={styles.messageText}>Message</Text>
      </Pressable>
      {failed ? <Text accessibilityRole="alert" style={styles.error}>Could not open the chat.</Text> : null}
    </View>
  );
}

/** The buttons under a name: Introduce a student for an advisor, then Message. */
function RowActions({ alum, advisor, onIntroduce }) {
  return (
    <View style={styles.actions}>
      {advisor ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Introduce a student"
          onPress={() => onIntroduce(alum)}
          style={({ pressed }) => [styles.introduce, pressed && styles.pressed]}
        >
          <Ionicons name="people-outline" size={18} color="#fff" />
          <Text style={styles.introduceText}>Introduce a student</Text>
        </Pressable>
      ) : null}
      <MessageAlum alum={alum} />
    </View>
  );
}

/**
 * One alum: name and class year, role, school and city; where a conversation
 * exists, its time, unread dot, status and last message; for an advisor, how
 * many students are talking to them.
 */
function AlumRow({ alum, convo, advisor, onIntroduce }) {
  const last = convo?.lastMessage;
  const snippet = last ? `${last.mine ? "You: " : ""}${last.body}` : alum.snippet;
  const unread = convo?.unreadCount ?? 0;
  return (
    <View testID="alum-row" style={styles.row}>
      <AlumniIcon name={alum.name} id={alum.id} character={alum.character} size={52} />
      <View style={styles.rowText}>
        <View style={styles.top}>
          {unread > 0 ? (
            <View accessible accessibilityRole="image" accessibilityLabel={`${unread} unread`} style={styles.dot} />
          ) : null}
          <Text style={[styles.name, styles.grow]}>{withClass(alum)}</Text>
          {last ? <Text style={styles.time}>{listTime(last.sentAt)}</Text> : null}
        </View>
        <Text style={styles.sub}>{[alum.currentRole, alum.school, alum.city].filter(Boolean).join(" · ")}</Text>
        {snippet ? (
          <Text numberOfLines={2} style={[styles.snippet, unread > 0 && styles.snippetUnread]}>
            {snippet}
          </Text>
        ) : null}
        {advisor ? (
          <GreenPill muted={!(alum.studentCount > 0)}>
            {alum.studentCount > 0 ? `Students talking to them: ${alum.studentCount}` : "No students talking to them yet"}
          </GreenPill>
        ) : null}
        {!advisor && alum.statusLabel ? (
          <View style={styles.statusRow}>
            <Pill tone={STATUS_TONE[alum.status]}>{alum.statusLabel}</Pill>
            <MessageAlum alum={alum} />
          </View>
        ) : (
          <>
            {alum.statusLabel ? (
              <View style={styles.statusAlone}>
                <Pill tone={STATUS_TONE[alum.status]}>{alum.statusLabel}</Pill>
              </View>
            ) : null}
            <RowActions alum={alum} advisor={advisor} onIntroduce={onIntroduce} />
          </>
        )}
      </View>
    </View>
  );
}

/** A recent role change from the alumni radar; its buttons once the alum is found. */
function RoleChangeRow({ row, alum, onIntroduce }) {
  return (
    <View testID="role-change-row" style={styles.row}>
      <AlumniIcon name={row.name} id={alum?.id} character={row.character} size={52} />
      <View style={styles.rowText}>
        <Text style={styles.name}>{row.name}</Text>
        <Text style={styles.sub}>{`Now ${row.newRole}`}</Text>
        <GreenPill>{`Matches ${row.matchLabel}`}</GreenPill>
        {alum ? <RowActions alum={alum} advisor onIntroduce={onIntroduce} /> : null}
      </View>
    </View>
  );
}

/** A white card of rows under its small capitals heading. */
function ListCard({ id, title, meta, children }) {
  return (
    <Card style={styles.list}>
      <View testID={`alumni-section-${id}`}>
        <View style={styles.listHead}>
          <Text style={[ui.eyebrow, styles.listTitle]}>{title}</Text>
          {meta ? <Text style={styles.listMeta}>{meta}</Text> : null}
        </View>
        {children.map((child, i) => (
          <View key={child.key}>
            {i > 0 ? <View style={styles.rule} /> : null}
            {child}
          </View>
        ))}
      </View>
    </Card>
  );
}

/** The alumni radar's rows, or none when the console cannot be read: role changes are an extra. */
async function loadRoleChanges(profileId) {
  try {
    const dashboard = await api.advisorDashboard(profileId);
    return dashboard?.alumniRadar ?? [];
  } catch {
    return [];
  }
}

/**
 * The Alumni Center inside Messages: the heading, the search, the magnolias,
 * then the lists. Every Message opens (or creates) the thread with that alum.
 */
export function AlumniCenter({ role }) {
  const advisor = role === "ADVISOR";
  const { session } = useSession();
  const { conversations } = useChat();
  const loadAlumni = advisor ? api.advisorAlumni : api.myAlumni;
  const { data: alumni, error, loading, reload } = useLoad(loadAlumni);
  const profileId = session?.profileId;
  const loadRadar = useCallback(() => (advisor ? loadRoleChanges(profileId) : Promise.resolve([])), [advisor, profileId]);
  const { data: radar } = useLoad(loadRadar);
  const [query, setQuery] = useState("");
  const [introducing, setIntroducing] = useState(null);

  const convoFor = useMemo(() => {
    const byUser = new Map(
      (conversations ?? []).filter((c) => c.other?.role === "ALUMNI").map((c) => [c.other.userId, c]),
    );
    return (alum) => byUser.get(alum.id) ?? null;
  }, [conversations]);

  const shown = alumni?.filter((alum) => matches(alum, query)) ?? [];
  const talking = shown
    .filter((alum) => alum.status || convoFor(alum))
    .sort((a, b) => String(convoFor(b)?.updatedAt ?? "").localeCompare(String(convoFor(a)?.updatedAt ?? "")));
  const notYet = shown.filter((alum) => !talking.includes(alum));
  const newReplies = talking.filter((alum) => convoFor(alum)?.unreadCount > 0).length;
  const byClassName = new Map((alumni ?? []).map((alum) => [withClass(alum), alum]));
  const roleChanges = (radar ?? []).filter((row) => row.matches > 0 && matches({ ...row, currentRole: row.newRole }, query));

  const row = (alum) => <AlumRow key={alum.id} alum={alum} convo={convoFor(alum)} advisor={advisor} onIntroduce={setIntroducing} />;

  return (
    <View style={styles.center}>
      <View style={styles.band}>
        <Text accessibilityRole="header" style={styles.heading}>
          Alumni Center
        </Text>
        <Text style={styles.line}>
          {advisor ? "Tulane grads already doing " : "Meet the Tulane grads already doing "}
          <Text style={styles.lineBold}>{advisor ? "the jobs your students want." : "the job you want."}</Text>
        </Text>
        <View style={styles.search}>
          <Ionicons name="search-outline" size={18} color={SUB} />
          <TextInput
            accessibilityLabel="Search alumni"
            placeholder="Search by firm, role or city"
            placeholderTextColor="#7a8a82"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => Keyboard.dismiss()}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Find an alum"
            onPress={() => Keyboard.dismiss()}
            style={({ pressed }) => [styles.find, pressed && styles.pressed]}
          >
            <Text style={styles.findText}>Find an alum</Text>
          </Pressable>
        </View>
        <AlumniArt count={Math.min(alumni?.length ?? GROUP_PEEPS.length, GROUP_PEEPS.length)} />
      </View>

      {loading && !alumni && !error ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.empty}>Loading alumni…</Text>
        </View>
      ) : (
        <Loadable loading={false} error={error} data={alumni} onRetry={reload}>
          {(list) => (
            <View style={styles.lists}>
              {list.length === 0 ? <Text style={styles.empty}>No alumni on Streetcar yet.</Text> : null}
              {list.length > 0 && shown.length === 0 && roleChanges.length === 0 ? (
                <Text style={styles.empty}>No alumni match that search.</Text>
              ) : null}

              {talking.length > 0 ? (
                <ListCard
                  id="conversations"
                  title="Your alumni conversations"
                  meta={`${plural(talking.length, "conversation", "conversations")} · ${newReplies} new`}
                >
                  {talking.map(row)}
                </ListCard>
              ) : null}

              {advisor && roleChanges.length > 0 ? (
                <ListCard id="changes" title="Recent role changes" meta="Matched against open student tracks">
                  {roleChanges.map((change) => (
                    <RoleChangeRow key={change.name} row={change} alum={byClassName.get(change.name)} onIntroduce={setIntroducing} />
                  ))}
                </ListCard>
              ) : null}

              {!advisor && notYet.length > 0 ? (
                <ListCard id="new" title="New to you" meta={`${plural(notYet.length, "alum", "alumni")} you have not written to`}>
                  {notYet.map(row)}
                </ListCard>
              ) : null}

              {advisor && shown.length > 0 ? (
                <ListCard
                  id="all"
                  title="Alumni"
                  meta={`${plural(list.length, "alum", "alumni")} · ${list.reduce((sum, alum) => sum + (alum.studentCount || 0), 0)} students talking to them`}
                >
                  {shown.map(row)}
                </ListCard>
              ) : null}
            </View>
          )}
        </Loadable>
      )}

      {advisor ? <IntroduceSheet visible={introducing != null} alum={introducing} onClose={() => setIntroducing(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { gap: 16 },
  band: {
    overflow: "hidden",
    alignItems: "center",
    paddingTop: 22,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: BAND,
  },
  heading: { fontSize: 44, lineHeight: 50, fontWeight: "800", color: DEEP, textAlign: "center" },
  line: { marginTop: 8, fontSize: 17, lineHeight: 23, fontWeight: "500", color: "#2f4a3e", textAlign: "center" },
  lineBold: { fontWeight: "700", color: LEAF },
  search: {
    alignSelf: "stretch",
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#cfe0d5",
    backgroundColor: colors.surface,
    zIndex: 2,
  },
  searchInput: { flex: 1, minWidth: 0, minHeight: 44, fontSize: 16, color: colors.ink },
  find: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: GREEN,
  },
  findText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  art: { alignSelf: "stretch", height: 150, marginTop: 8, justifyContent: "flex-end" },
  corner: { position: "absolute", bottom: 0 },
  cornerLeft: { left: -14 },
  cornerRight: { right: -14 },
  group: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center" },
  groupGap: { marginLeft: -14 },
  flip: { transform: [{ scaleX: -1 }] },
  loading: { alignItems: "center", gap: 8, paddingVertical: 24 },
  lists: { gap: 16 },
  empty: { fontSize: 14, color: colors.muted, textAlign: "center" },
  list: { paddingVertical: 14 },
  listHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 12 },
  listTitle: { marginBottom: 0, color: SUB },
  listMeta: { fontSize: 13, color: colors.muted2, fontVariant: ["tabular-nums"] },
  rule: { height: 1, backgroundColor: colors.hairline },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 14 },
  rowText: { flex: 1, minWidth: 0 },
  top: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.burgundy },
  name: { fontSize: 17, fontWeight: "700", color: colors.ink },
  grow: { flex: 1, minWidth: 0 },
  time: { fontSize: 13, color: colors.muted2, fontVariant: ["tabular-nums"] },
  sub: { marginTop: 2, fontSize: 14, lineHeight: 19, color: SUB },
  snippet: { marginTop: 6, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  snippetUnread: { fontWeight: "700", color: colors.ink },
  statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 10 },
  statusAlone: { flexDirection: "row", marginTop: 10 },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 13, fontWeight: "600" },
  green: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "#e3f1e7",
  },
  greenMuted: { backgroundColor: "#f0efeb" },
  greenText: { flexShrink: 1, fontSize: 13, fontWeight: "600", color: GREEN },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 8, marginTop: 10 },
  introduce: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: GREEN,
  },
  introduceText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  messageWrap: { alignItems: "flex-end" },
  message: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  messageText: { fontSize: 15, fontWeight: "600", color: colors.ink },
  pressed: { opacity: 0.7 },
  error: { marginTop: 4, fontSize: 13, color: colors.rose },
});
