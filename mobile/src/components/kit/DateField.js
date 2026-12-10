import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, radius, type } from "../../theme";
import { Sheet, useStill } from "./Sheet";

/* ══ DateField ═══════════════════════════════════════════
   A field that opens a sheet of scroll wheels: the day, and in datetime
   mode the hour and the quarter hour. The wheels snap to a row; under
   Reduce Motion they still scroll, and settle on a row without the
   animated snap. Built from React Native parts, so no native picker
   package is needed (Decision 8). */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MINUTES = [0, 15, 30, 45];
/* how far the day wheel reaches either side of the chosen day */
const DAYS_BEFORE = 30;
const DAYS_AFTER = 240;
/* a wheel row, and how many rows a wheel shows */
const ROW = 44;
const VISIBLE_ROWS = 5;

const pad = (n) => String(n).padStart(2, "0");
const dayOf = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);

/** The value as a Date: "2026-12-14" is that local day, any other ISO string its instant. Null when unset or unreadable. */
function parse(value) {
  if (!value) return null;
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const hourLabel = (hour) => `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? "AM" : "PM"}`;

/** "Dec 14, 2026", and in datetime mode "Dec 14, 2026, 11:30 AM". */
function display(date, mode) {
  const day = `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  if (mode !== "datetime") return day;
  const hour = date.getHours();
  return `${day}, ${hour % 12 === 0 ? 12 : hour % 12}:${pad(date.getMinutes())} ${hour < 12 ? "AM" : "PM"}`;
}

/** What the wheels offer and where they start, worked out as the sheet opens. */
function openPicker(value, minimumDate) {
  const now = new Date();
  const minimum = minimumDate ? dayOf(new Date(minimumDate)) : null;
  let chosen = parse(value) ?? now;
  if (minimum && chosen < minimum) chosen = minimum;
  const start = minimum ?? addDays(dayOf(chosen), -DAYS_BEFORE);
  const last = addDays(dayOf(chosen), DAYS_AFTER);
  const year = chosen.getFullYear();
  const days = [];
  for (let day = start; day <= last; day = addDays(day, 1)) {
    const label = `${WEEKDAYS[day.getDay()]}, ${MONTHS[day.getMonth()]} ${day.getDate()}`;
    days.push({ date: day, label: day.getFullYear() === year ? label : `${label}, ${day.getFullYear()}` });
  }
  const dayIndex = Math.max(
    0,
    days.findIndex((d) => d.date.getTime() === dayOf(chosen).getTime()),
  );
  return {
    days,
    day: dayIndex,
    hour: chosen.getHours(),
    minute: Math.floor(chosen.getMinutes() / 15),
  };
}

function Wheel({ testID, label, items, index, onPick, still, style }) {
  const scroller = useRef(null);
  const clamp = (i) => Math.min(items.length - 1, Math.max(0, i));
  const scrollTo = (i, animated) => scroller.current?.scrollTo({ x: 0, y: i * ROW, animated });
  const settle = (event) => {
    const i = clamp(Math.round(event.nativeEvent.contentOffset.y / ROW));
    if (still) scrollTo(i, false);
    onPick(i);
  };

  return (
    <View style={[styles.wheel, style]}>
      <View pointerEvents="none" style={styles.band} />
      <ScrollView
        ref={scroller}
        testID={testID}
        accessibilityLabel={label}
        contentOffset={{ x: 0, y: index * ROW }}
        onLayout={() => scrollTo(index, false)}
        snapToInterval={still ? undefined : ROW}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.wheelContent}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={still ? settle : undefined}
      >
        {items.map((item, i) => (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: i === index }}
            onPress={() => {
              onPick(i);
              scrollTo(i, !still);
            }}
            style={styles.item}
          >
            <Text numberOfLines={1} style={[styles.itemText, i === index && styles.itemChosen]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const HOURS = Array.from({ length: 24 }, (_, hour) => ({ key: String(hour), label: hourLabel(hour) }));
const QUARTERS = MINUTES.map((minute) => ({ key: String(minute), label: pad(minute) }));

/**
 * A date, or a date and time, picked on wheels. `value` is an ISO-8601
 * string or null. Done calls `onChange` with "YYYY-MM-DD" in date mode, and
 * with the picked local time as a full ISO string in datetime mode. Days
 * before `minimumDate` are not offered.
 */
export function DateField({ label, value, onChange, mode = "date", minimumDate }) {
  const still = useStill();
  const [picker, setPicker] = useState(null);
  const shown = parse(value);
  const text = shown ? display(shown, mode) : "Not set";

  const pick = (wheel) => (i) => setPicker((p) => ({ ...p, [wheel]: i }));
  const done = () => {
    const day = picker.days[picker.day].date;
    if (mode === "datetime") {
      onChange(
        new Date(day.getFullYear(), day.getMonth(), day.getDate(), picker.hour, MINUTES[picker.minute]).toISOString(),
      );
    } else {
      onChange(`${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`);
    }
    setPicker(null);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${text}`}
        onPress={() => setPicker(openPicker(value, minimumDate))}
        style={styles.field}
      >
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, !shown && { color: colors.muted2 }]}>{text}</Text>
      </Pressable>
      <Sheet
        visible={picker !== null}
        onClose={() => setPicker(null)}
        title={label}
        height="auto"
        footer={
          <Pressable accessibilityRole="button" accessibilityLabel="Done" onPress={done} style={styles.done}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        }
      >
        {picker ? (
          <View style={styles.wheels}>
            <Wheel
              testID="date-wheel-day"
              label="Day"
              items={picker.days.map((d) => ({ key: d.date.toDateString(), label: d.label }))}
              index={picker.day}
              onPick={pick("day")}
              still={still}
              style={{ flex: 2 }}
            />
            {mode === "datetime" ? (
              <>
                <Wheel testID="date-wheel-hour" label="Hour" items={HOURS} index={picker.hour} onPick={pick("hour")} still={still} />
                <Wheel
                  testID="date-wheel-minute"
                  label="Minutes"
                  items={QUARTERS}
                  index={picker.minute}
                  onPick={pick("minute")}
                  still={still}
                />
              </>
            ) : null}
          </View>
        ) : null}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  label: { ...type.eyebrow },
  value: { marginTop: 2, fontSize: 16, color: colors.ink },
  wheels: { flexDirection: "row", gap: 8 },
  wheel: { flex: 1, height: ROW * VISIBLE_ROWS },
  band: {
    position: "absolute",
    left: 0,
    right: 0,
    top: ROW * Math.floor(VISIBLE_ROWS / 2),
    height: ROW,
    borderRadius: radius,
    backgroundColor: colors.sidebar,
  },
  wheelContent: { paddingVertical: ROW * Math.floor(VISIBLE_ROWS / 2) },
  item: { height: ROW, minHeight: 44, alignItems: "center", justifyContent: "center" },
  itemText: { fontSize: 17, color: colors.muted },
  itemChosen: { color: colors.ink, fontWeight: "600" },
  done: {
    minHeight: 44,
    borderRadius: radius,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.ink,
  },
  doneText: { fontSize: 15, fontWeight: "600", color: "#fff" },
});
