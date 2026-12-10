import { Children } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../../theme";

/* A long single word in a third-width tile shrinks to this fraction of its size rather than being cut off. */
const MIN_LABEL_SCALE = 0.7;

/** One figure on a white hairline card: its label, the value, and a muted line under it. */
export function StatTile({ label, value, sub }) {
  return (
    <View testID="stat-tile" style={styles.tile}>
      <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={MIN_LABEL_SCALE} style={styles.label}>
        {label}
      </Text>
      <Text style={styles.value}>{value}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

/** Tiles laid out `columns` to a row; a short last row keeps its tiles the same width. */
export function TileGrid({ columns = 2, children }) {
  const tiles = Children.toArray(children);
  const rows = [];
  for (let i = 0; i < tiles.length; i += columns) rows.push(tiles.slice(i, i + columns));
  return (
    <View style={styles.grid}>
      {rows.map((row, r) => (
        <View key={r} testID="tile-row" style={styles.row}>
          {row.map((tile, c) => (
            <View key={c} style={styles.cell}>
              {tile}
            </View>
          ))}
          {Array.from({ length: columns - row.length }, (_, k) => (
            <View key={`gap${k}`} style={styles.cell} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  row: { flexDirection: "row", gap: 10 },
  cell: { flex: 1 },
  tile: {
    flex: 1,
    padding: 14,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  label: { fontSize: 11, fontWeight: "600", letterSpacing: 1.2, textTransform: "uppercase", color: colors.muted2 },
  value: { marginTop: 6, fontSize: 26, fontWeight: "800", letterSpacing: -0.6, color: colors.ink, fontVariant: ["tabular-nums"] },
  sub: { marginTop: 2, fontSize: 13, color: colors.muted },
});
