import { View } from "react-native";
import { useCharacter } from "../lib/useCharacter";
import { useSession } from "../lib/session";
import { Portrait } from "./character/Portrait";
import { TAB_ICONS } from "./icons";

/* ══ TabIcon ═════════════════════════════════════════════
   A tab-bar glyph. After animate-ui's animated Lucide icons (web only): each
   icon lives in its own file under ./icons and moves its parts when its tab
   is focused. Lucide has no filled variants, so focused and unfocused wear the
   same strokes and only the colour, from the tab bar, tells them apart. The
   tab bar supplies the label, so the glyph is decorative and hidden from
   screen readers. `name` may carry "-outline"; both spellings find the icon.
   The name "portrait" is the signed-in person's own character, cut to the
   face (the alum's Me tab), with a ring while its tab is focused. */

/** The signed-in person's face, or their initials while they have no character. */
function MyPortrait({ focused, size }) {
  const { session } = useSession();
  const [character] = useCharacter();
  return <Portrait testID="tab-portrait" character={character} name={session?.displayName} size={size} ring={focused} shape="face" />;
}

/** A tab-bar glyph that moves when its tab is chosen. */
export function TabIcon({ name, focused, color, size }) {
  const Icon = TAB_ICONS[name.replace(/-outline$/, "")];
  return (
    <View testID="tab-icon" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {name === "portrait" ? (
        <MyPortrait focused={focused} size={size} />
      ) : Icon ? (
        <Icon color={color} size={size} play={focused} />
      ) : null}
    </View>
  );
}
