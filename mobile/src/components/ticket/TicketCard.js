import { useEffect, useState } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Portrait } from "../character/Portrait";
import { useStill } from "../kit/Sheet";
import { colors } from "../../theme";

/* ══ The Streetcar ticket ════════════════════════════════
   The Student ID card the onboarding scan prints (scan2's Option 2, laid
   out as the storyboard's Option B, frames 12 and 13): the strip with the
   wordmark and STUDENT, the student's own character as a head and
   shoulders portrait beside their name, the program on its own line with
   the class under it, then each row across the whole card. The back,
   shown once the card flips, carries the strongest path and the student's
   own signals. The account sheet's Your record shows the same card. */

const STRIP = ["#bfe8cf", "#bfddf3", "#d9ccf2", "#f7c5cc", "#fad2b4", "#f8e7a6"];
const BACK = ["#bfddf3", "#d9ccf2", "#f7c5cc"];
const PHOTO_TINT = "#bfddf3";

/** The portrait's frame: 104 wide and 128 tall (1.23 times), so the whole head stays in (Portrait). */
export const PHOTO = { width: 104, height: 128 };

/* the portrait prints top to bottom over 1.3 s from 0.15 s, a bright edge running down it */
const PRINT = { delay: 150, duration: 1300 };

/** The student's photo; `printing` prints it in, unless Reduce Motion is on. */
function Photo({ character, name, printing }) {
  const still = useStill();
  const [print] = useState(() => new Animated.Value(0));
  const run = printing && still === false;

  useEffect(() => {
    if (!run) return undefined;
    const anim = Animated.timing(print, { toValue: 1, ...PRINT, easing: Easing.linear, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [run, print]);

  return (
    <View style={styles.photo}>
      <Portrait testID="ticket-portrait" shape="bust" character={character} name={name} size={PHOTO.width} height={PHOTO.height} />
      {run && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.unprinted,
            { transform: [{ translateY: print.interpolate({ inputRange: [0, 1], outputRange: [0, PHOTO.height + 12] }) }] },
          ]}
        >
          <LinearGradient colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.95)"]} style={styles.edge} />
        </Animated.View>
      )}
    </View>
  );
}

/** "Class of 2027" for a year or a graduation term such as "May 2027"; a standing such as "Junior" as it is. */
export function classLine(value) {
  return /\b\d{4}\b/.test(value) ? `Class of ${value}` : String(value);
}

/**
 * The front of the ticket. `rows` are `{ label, value }`, a value being text or any node. `classOf`
 * adds `Class of <classOf>` under the program. `printing` prints the portrait in. `children` lie over
 * the whole face (the scan's sheen).
 */
export function TicketCard({ name, program, classOf, character, rows = [], printing = false, testID = "ticket-front", children }) {
  return (
    <View testID={testID} style={styles.card}>
      <LinearGradient colors={STRIP} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.strip}>
        <Image
          source={require("../../../assets/streetcar-wordcar.png")}
          accessible={false}
          resizeMode="contain"
          style={styles.wordcar}
        />
        <Text style={styles.student}>Student</Text>
      </LinearGradient>
      <View style={styles.face}>
        <View style={styles.who}>
          <Photo character={character} name={name} printing={printing} />
          <View style={styles.names}>
            <Text testID="ticket-name" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.name}>
              {name}
            </Text>
            {program ? (
              <Text testID="ticket-program" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.program}>
                {program}
              </Text>
            ) : null}
            {classOf ? <Text style={styles.program}>{classLine(classOf)}</Text> : null}
          </View>
        </View>
        <View style={styles.rows}>
          {rows.map(({ label, value }) => (
            <View key={label} testID={`ticket-row-${label}`} style={styles.row}>
              <Text style={styles.rowLabel}>{label}</Text>
              <View style={styles.rowValue}>
                {typeof value === "string" ? (
                  <Text numberOfLines={1} style={styles.rowText}>
                    {value}
                  </Text>
                ) : (
                  value
                )}
              </View>
            </View>
          ))}
        </View>
      </View>
      {children}
    </View>
  );
}

/**
 * The back of the ticket: STRONGEST PATH, the path and its match (`percent`, left out when
 * unknown), the student's name and program each on its own line, the ticket mark, and `signals`,
 * the student's own figures as pills, the last one dark.
 */
export function TicketBack({ path, percent, signals = [], name, program, testID = "ticket-back" }) {
  return (
    <LinearGradient testID={testID} colors={BACK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.back}>
      <View style={styles.backTop}>
        <View style={styles.backWords}>
          <Text style={styles.backEyebrow}>Strongest path</Text>
          <Text style={styles.backPath}>{path}</Text>
          {typeof percent === "number" ? <Text style={styles.backMatch}>{`${percent}% match`}</Text> : null}
          {name ? (
            <Text testID="ticket-back-name" style={styles.backWho}>
              {name}
            </Text>
          ) : null}
          {program ? (
            <Text testID="ticket-back-program" style={styles.backWho}>
              {program}
            </Text>
          ) : null}
        </View>
        <View testID="ticket-mark" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.mark}>
          <Ionicons name="ticket-outline" size={40} color={colors.ink} />
        </View>
      </View>
      {signals.length > 0 && (
        <View accessibilityLabel="Signals" style={styles.pills}>
          {signals.map((signal, i) => {
            const last = i === signals.length - 1;
            return (
              <View key={signal} style={[styles.pill, last && styles.pillDark]}>
                <Text style={[styles.pillText, last && { color: "#fff" }]}>{signal}</Text>
              </View>
            );
          })}
        </View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { overflow: "hidden", borderRadius: 20, borderWidth: 2.5, borderColor: colors.ink, backgroundColor: colors.surface },
  strip: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: 2.5,
    borderBottomColor: colors.ink,
  },
  wordcar: { height: 22, width: 96 },
  student: { fontSize: 11, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.ink2 },
  face: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14 },
  who: { flexDirection: "row", alignItems: "center", gap: 14 },
  photo: {
    overflow: "hidden",
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: PHOTO_TINT,
  },
  unprinted: { ...StyleSheet.absoluteFillObject, backgroundColor: "#fff" },
  edge: { position: "absolute", left: 0, right: 0, top: -18, height: 18 },
  names: { flex: 1, minWidth: 0 },
  name: { fontSize: 24, lineHeight: 26, fontWeight: "900", letterSpacing: -0.8, color: colors.ink },
  program: { marginTop: 4, fontSize: 13.5, lineHeight: 18, color: colors.muted },
  rows: { marginTop: 14, borderTopWidth: 1, borderTopColor: colors.hairline },
  row: { flexDirection: "row", alignItems: "center", minHeight: 36, borderBottomWidth: 1, borderBottomColor: colors.hairline },
  rowLabel: { width: 100, fontSize: 10, fontWeight: "800", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2 },
  rowValue: { flex: 1, minHeight: 20, justifyContent: "center" },
  rowText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  back: { overflow: "hidden", borderRadius: 20, borderWidth: 2.5, borderColor: colors.ink, padding: 20 },
  backTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  backWords: { flex: 1, minWidth: 0 },
  backEyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.ink2 },
  backPath: { marginTop: 8, fontSize: 30, lineHeight: 31, fontWeight: "900", letterSpacing: -1.1, color: colors.ink },
  backMatch: { marginTop: 6, fontSize: 14, fontWeight: "700", color: colors.ink2 },
  backWho: { marginTop: 6, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  mark: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2.5,
    borderColor: colors.ink,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  pills: { marginTop: 18, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, borderWidth: 2, borderColor: colors.ink, backgroundColor: "#fff" },
  pillDark: { backgroundColor: colors.ink },
  pillText: { fontSize: 14, fontWeight: "700", color: colors.ink },
});
