import { StyleSheet, Text, View } from "react-native";
import { colors, type } from "../../theme";

/**
 * The top of a Messages tab (S38): the heavy caps title (the caller passes its
 * trailing period, "MESSAGES."), the line under it on what is new, and `right`
 * beside the title, such as the New button. The title shrinks to stay on one
 * line rather than break mid-word at 390 pt.
 */
export function MessagesHero({ title, line, right }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.title}>
          {title}
        </Text>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {line ? <Text style={styles.line}>{line}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 8, marginBottom: 4 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { ...type.hero, flexShrink: 1 },
  right: { marginLeft: "auto" },
  line: { marginTop: 6, fontSize: 16, lineHeight: 22, color: colors.ink2 },
});
