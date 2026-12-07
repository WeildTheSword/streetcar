import { StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";
import { DAY_NAMES, formatTime, parseMeeting } from "../lib/meeting";

/* A Monday-to-Friday week, hours down the side, each course a block placed by
   its time. Blocks that overlap sit side by side and are outlined in red. */

const PASTELS = ["#BFE8CF", "#BFDDF3", "#D9CCF2", "#F7C5CC", "#FAD2B4", "#F8E7A6"];
const HOUR = 44;
const GUTTER = 40;
const DAYS = ["M", "T", "W", "R", "F"];

const hourLabel = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h >= 12 ? "pm" : "am"}`;

/** Splits one day's blocks into side-by-side lanes: each gets a lane and its group's lane count. */
function lay(blocks) {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || a.end - b.end);
  const out = [];
  let group = [];
  let groupEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, ...group.map((g) => g.lane + 1));
    group.forEach((g) => out.push({ ...g, lanes, clash: lanes > 1 }));
    group = [];
  };
  for (const b of sorted) {
    if (group.length && b.start >= groupEnd) flush();
    const ends = [];
    group.forEach((g) => {
      ends[g.lane] = Math.max(ends[g.lane] ?? 0, g.end);
    });
    let lane = ends.findIndex((e) => e <= b.start);
    if (lane === -1) lane = ends.length;
    group.push({ ...b, lane });
    groupEnd = Math.max(groupEnd, b.end);
  }
  flush();
  return out;
}

/** `courses` are {code, meeting}; those whose meeting cannot be read are left off. */
export function WeekGrid({ courses }) {
  const timed = courses
    .map((c, index) => ({ code: c.code, slot: parseMeeting(c.meeting), color: PASTELS[index % PASTELS.length] }))
    .filter((c) => c.slot);
  const first = Math.min(8, ...timed.map((c) => Math.floor(c.slot.start / 60)));
  const last = Math.max(17, ...timed.map((c) => Math.ceil(c.slot.end / 60)));
  const hours = Array.from({ length: last - first }, (_, i) => first + i);

  return (
    <View testID="week-grid" style={styles.grid}>
      <View style={styles.head}>
        <View style={{ width: GUTTER }} />
        {DAYS.map((d) => (
          <Text key={d} style={styles.dayName} accessibilityElementsHidden importantForAccessibility="no">
            {DAY_NAMES[d].slice(0, 3)}
          </Text>
        ))}
      </View>
      <View style={styles.body}>
        <View style={{ width: GUTTER }}>
          {hours.map((h) => (
            <Text key={h} style={styles.hour}>
              {hourLabel(h)}
            </Text>
          ))}
        </View>
        {DAYS.map((d) => {
          const blocks = lay(
            timed
              .filter((c) => c.slot.days.includes(d))
              .map((c) => ({ code: c.code, color: c.color, start: c.slot.start, end: c.slot.end })),
          );
          return (
            <View key={d} style={styles.column}>
              {hours.map((h) => (
                <View key={h} style={styles.cell} />
              ))}
              {blocks.map((b) => (
                <View
                  key={b.code}
                  accessible
                  accessibilityLabel={`${b.code}, ${DAY_NAMES[d]}, ${formatTime(b.start)} to ${formatTime(b.end)}`}
                  style={[
                    styles.block,
                    {
                      backgroundColor: b.color,
                      top: ((b.start - first * 60) / 60) * HOUR,
                      height: ((b.end - b.start) / 60) * HOUR - 1,
                      left: `${(b.lane / b.lanes) * 100}%`,
                      width: `${100 / b.lanes}%`,
                    },
                    b.clash && styles.clash,
                  ]}
                >
                  <Text style={styles.code} numberOfLines={1}>
                    {b.code}
                  </Text>
                  <Text style={styles.time} numberOfLines={1}>
                    {formatTime(b.start)}
                  </Text>
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { marginTop: 4 },
  head: { flexDirection: "row", paddingBottom: 6 },
  dayName: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "600", color: colors.muted },
  body: { flexDirection: "row" },
  hour: { height: HOUR, fontSize: 10, color: colors.muted2, marginTop: -6 },
  column: { flex: 1, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.hairlineStrong },
  cell: { height: HOUR, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  block: { position: "absolute", borderRadius: 6, padding: 3, overflow: "hidden" },
  clash: { borderWidth: 1.5, borderColor: colors.danger },
  code: { fontSize: 10, fontWeight: "700", color: colors.ink },
  time: { fontSize: 9, color: colors.ink2 },
});
