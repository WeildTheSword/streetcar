import { View } from "react-native";
import { TAB_ICONS } from "./icons";

/* ══ TabIcon ═════════════════════════════════════════════
   A tab-bar glyph. After animate-ui's animated Lucide icons (web only): each
   icon lives in its own file under ./icons and moves its parts when its tab
   is focused. Lucide has no filled variants, so focused and unfocused wear the
   same strokes and only the colour, from the tab bar, tells them apart. The
   tab bar supplies the label, so the glyph is decorative and hidden from
   screen readers. `name` may carry "-outline"; both spellings find the icon. */

/** A tab-bar glyph that moves when its tab is chosen. */
export function TabIcon({ name, focused, color, size }) {
  const Icon = TAB_ICONS[name.replace(/-outline$/, "")];
  return (
    <View testID="tab-icon" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Icon ? <Icon color={color} size={size} play={focused} /> : null}
    </View>
  );
}
