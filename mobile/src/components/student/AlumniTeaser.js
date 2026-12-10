import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Portrait } from "../character/Portrait";
import { MagnoliaCorner } from "../chat/AlumniCenter";
import { api } from "../../lib/api";
import { colors } from "../../theme";

/* ══ AlumniTeaser ════════════════════════════════════════
   The foot of My Path (S23), after the web's AlumniTeaser: a magnolia band
   with the Alumni Center's line, three of the real alumni, and the way into
   the Alumni Center in Messages. If the alumni cannot be read, the band
   shows without faces. */

/* how many alumni faces the band shows */
const FACES = 3;
const FACE = 84;
const SERIF = Platform.select({ ios: "Georgia", default: "serif" });

/** "Ana Chen '22", or the name alone when the class year is missing. */
const withClass = (alum) => (alum.gradYear ? `${alum.name} '${String(alum.gradYear).slice(-2)}` : alum.name);

export function AlumniTeaser() {
  const [alumni, setAlumni] = useState([]);

  useEffect(() => {
    let alive = true;
    api
      .myAlumni()
      .then((list) => alive && setAlumni(Array.isArray(list) ? list.slice(0, FACES) : []))
      .catch(() => {}); // an invitation: the Alumni Center reports its own errors
    return () => {
      alive = false;
    };
  }, []);

  return (
    <View testID="alumni-teaser" style={styles.band}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        <MagnoliaCorner size={170} flip />
      </View>
      <Text accessibilityRole="header" style={styles.heading}>
        Alumni Center
      </Text>
      <Text style={styles.line}>
        Meet the Tulane grads already doing <Text style={styles.lineBold}>the job you want.</Text>
      </Text>

      {alumni.length > 0 && (
        <View style={styles.faces}>
          {alumni.map((alum) => (
            <View key={alum.id} style={styles.alum}>
              <Portrait testID="alumni-face" name={alum.name} character={alum.character ?? null} size={FACE} />
              <Text style={styles.name}>{withClass(alum)}</Text>
              {alum.currentRole ? <Text style={styles.role}>{alum.currentRole}</Text> : null}
            </View>
          ))}
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open the Alumni Center"
        onPress={() => router.navigate("/student/messages?filter=alumni")}
        style={({ pressed }) => [styles.open, pressed && { opacity: 0.85 }]}
      >
        <Text style={styles.openText}>Open the Alumni Center</Text>
        <Ionicons name="arrow-forward" size={18} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    overflow: "hidden",
    marginTop: 24,
    paddingVertical: 24,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#d6e8dc",
    backgroundColor: "#eef6f0",
    gap: 16,
  },
  heading: { fontFamily: SERIF, fontSize: 40, lineHeight: 46, fontWeight: "700", color: "#1e3d2f" },
  line: { marginTop: -8, fontSize: 18, lineHeight: 24, color: "#2f4d3e" },
  lineBold: { fontWeight: "700", color: "#3f8a63" },
  faces: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  alum: { flex: 1, minWidth: 0, alignItems: "center" },
  name: { marginTop: 8, fontSize: 14.5, lineHeight: 18, fontWeight: "600", color: colors.ink, textAlign: "center" },
  role: { marginTop: 2, fontSize: 12.5, lineHeight: 16, color: colors.muted, textAlign: "center" },
  open: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 44,
    height: 52,
    borderRadius: 12,
    backgroundColor: "#2f5d4b",
  },
  openText: { fontSize: 16, fontWeight: "600", color: "#fff" },
});
