import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../../theme";

/* a label too wide for its segment ("Interview" in four on a 390 pt phone) shrinks this far rather than being cut off */
const LABEL_MIN_SCALE = 0.75;

/**
 * A row of options, one chosen: `options` is `[{ key, label, count, dot }]`.
 * The chosen one is black with white text; `count` follows the label and
 * `dot` marks something unread. Each option is a 44 pt button.
 */
export function Segmented({ options, value, onChange, accessibilityLabel }) {
  return (
    <View accessibilityLabel={accessibilityLabel} style={styles.row}>
      {options.map((option) => {
        const selected = option.key === value;
        const name = [option.label, option.count != null && String(option.count), option.dot && "unread"]
          .filter(Boolean)
          .join(", ");
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.key)}
            style={[styles.option, selected && styles.selected]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={LABEL_MIN_SCALE}
              style={[styles.label, selected && styles.labelSelected]}
            >
              {option.label}
            </Text>
            {option.count != null ? (
              <Text style={[styles.count, selected && styles.countSelected]}>{String(option.count)}</Text>
            ) : null}
            {option.dot ? <View testID={`segmented-dot-${option.key}`} style={styles.dot} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  option: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  selected: { backgroundColor: colors.ink },
  label: { flexShrink: 1, fontSize: 14, fontWeight: "600", color: colors.ink },
  labelSelected: { color: "#fff" },
  count: { fontSize: 12, fontWeight: "600", color: colors.muted, fontVariant: ["tabular-nums"] },
  countSelected: { color: "rgba(255,255,255,0.75)" },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.burgundy },
});
