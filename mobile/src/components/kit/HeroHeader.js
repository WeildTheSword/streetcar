import { StyleSheet, Text, View } from "react-native";
import { colors, type } from "../../theme";
import { SunArt } from "./SunArt";

/* how far a title too wide for the screen may shrink (52 pt to 26): "APPLICATIONS." or a long first
   name on a 390 pt phone shrinks to fit its line rather than breaking a word */
const TITLE_MIN_SCALE = 0.5;

/**
 * The top of a redesigned screen: the eyebrow, the heavy caps title (the
 * caller passes its trailing period, "COURSES."), an optional caps subline and
 * muted lede, and the still sun at the top right (`art={null}` for none).
 * `right` is an optional node beside the title, such as a New button.
 */
export function HeroHeader({ eyebrow, title, subline, lede, art = "sun", right }) {
  return (
    <View style={styles.wrap}>
      {art === "sun" ? (
        <View style={styles.art}>
          <SunArt size={96} />
        </View>
      ) : null}
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <View style={styles.titleRow}>
        <Text
          accessibilityRole="header"
          numberOfLines={String(title).split("\n").length}
          adjustsFontSizeToFit
          minimumFontScale={TITLE_MIN_SCALE}
          style={styles.title}
        >
          {title}
        </Text>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {subline ? <Text style={styles.subline}>{subline}</Text> : null}
      {lede ? <Text style={styles.lede}>{lede}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "relative", paddingTop: 8, marginBottom: 16 },
  /* behind the words: a long subline runs under the lower cloud and stays readable */
  art: { position: "absolute", top: -12, right: -8, zIndex: -1 },
  eyebrow: { ...type.eyebrow, marginBottom: 6 },
  titleRow: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  title: { ...type.hero, flexShrink: 1 },
  right: { marginLeft: "auto", paddingBottom: 6 },
  subline: { ...type.heroSub, marginTop: 6 },
  lede: { marginTop: 10, fontSize: 15, lineHeight: 21, color: colors.muted, maxWidth: 520 },
});
