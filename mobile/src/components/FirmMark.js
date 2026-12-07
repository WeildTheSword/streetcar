import { Image, StyleSheet, Text, View } from "react-native";
import { FIRM_LOGOS } from "./firmLogos";

/* A firm's mark for a dark row: its own wordmark on a white plate when
   FIRM_LOGOS has one, so the black ink reads on the dark; otherwise its
   initials in a translucent box, as before. */

/** `name` the firm; `mark` its initials when the API gives them, else the name's first two letters. */
export function FirmMark({ name, mark }) {
  const logo = FIRM_LOGOS[name];
  if (logo) {
    const height = logo.height * 0.62;
    return (
      <View style={styles.plate}>
        <Image
          source={logo.source}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`${name} logo`}
          resizeMode="contain"
          style={{ height, width: height * logo.ratio }}
        />
      </View>
    );
  }
  return (
    <View style={styles.box}>
      <Text style={styles.initials}>{mark ?? name.slice(0, 2).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { height: 34, borderRadius: 6, backgroundColor: "#fff", paddingHorizontal: 8, alignItems: "center", justifyContent: "center" },
  box: { width: 34, height: 34, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 11, fontWeight: "700", color: "#fff" },
});
