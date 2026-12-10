import { Redirect, Tabs } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../lib/session";
import { useChat } from "../lib/useChat";
import { useHuddle } from "../lib/useHuddle";
import { Huddle } from "./Huddle";
import { FrozenFrame } from "./crowd/FrozenFrame";
import { TabIcon } from "./TabIcon";
import { DawnGuide } from "./dawn/DawnGuide";
import { CharacterTip, HeaderCharacter } from "./shell/HeaderCharacter";
import { colors } from "../theme";

/* how tall the frozen frame stands in the header, pt */
const HEADER_FRAME_H = 58;

/* the tab labels: the web's names in full, shrunk to fit a narrow screen rather than cut (S15) */
const LABEL = { fontSize: 10, fontWeight: "600" };

/* a hidden tab's place in the bar: nothing */
const NO_BUTTON = () => null;

/* the roles whose header carries their character, which opens the account (S53, A01);
   an alum's account is their Me tab, so their header has none (Decision 5) */
const WITH_CHARACTER = ["STUDENT", "ADVISOR"];
const headerCharacter = () => <HeaderCharacter />;

/** One tab's label: its whole title on one line, scaled down to 80% before it would be cut. */
function TabLabel({ color, children }) {
  return (
    <Text testID="tab-label" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[LABEL, { color }]}>
      {children}
    </Text>
  );
}

/**
 * Bottom tabs for one role. Signed-out users go to the welcome and the wrong role
 * goes back to the landing redirect, mirroring the web app's RequireAuth.
 * `tabs` ({ name, title, icon }) are the bar, in order; every route named in
 * `hidden` is declared with no button, so it is not drawn in the bar.
 */
export function RoleTabs({ role, tabs, hidden = [] }) {
  const { session, restoring } = useSession();
  const insets = useSafeAreaInsets();
  const { unread } = useChat();
  /* an appointment under way (SCRUM-163): read only for someone allowed on this side */
  const allowed = session && session.role === role && session.hasCharacter !== false;
  const [huddle, toggleHuddle] = useHuddle(allowed ? session.token : null);
  if (restoring) return null;
  if (!session) return <Redirect href="/start" />;
  if (session.role !== role) return <Redirect href="/" />;
  /* no character yet: that comes first (SCRUM-150) */
  if (session.hasCharacter === false) return <Redirect href="/character" />;

  /* the huddle, while there is one, is pinned above everything and takes
     the status bar's space, so the header below it does not leave that gap again */
  const top = huddle ? 0 : insets.top;
  const withCharacter = WITH_CHARACTER.includes(role);
  return (
    <View style={styles.side}>
      {huddle ? (
        <View style={[styles.huddle, { paddingTop: insets.top + 8 }]}>
          <Huddle huddle={huddle} onToggle={toggleHuddle} />
        </View>
      ) : null}
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.burgundy,
          tabBarInactiveTintColor: colors.muted2,
          tabBarStyle: { backgroundColor: colors.sidebar, borderTopColor: colors.hairline, paddingHorizontal: 12 },
          tabBarLabelStyle: LABEL,
          tabBarLabel: TabLabel,
          /* every page wears the welcome's frozen frame, centred, in place of its name */
          headerTitle: () => <FrozenFrame height={HEADER_FRAME_H} />,
          headerTitleAlign: "center",
          headerRight: withCharacter ? headerCharacter : undefined,
          headerStyle: { backgroundColor: colors.sidebar, height: top + HEADER_FRAME_H + 16 },
          headerStatusBarHeight: top,
          headerShadowVisible: false,
          sceneStyle: { backgroundColor: colors.canvas },
        }}
      >
        {tabs.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              /* the alum's Messages is their index route, so the badge follows the title */
              tabBarBadge: tab.title === "Messages" && unread > 0 ? (unread > 99 ? "99+" : unread) : undefined,
              tabBarBadgeStyle: { backgroundColor: colors.burgundy },
              tabBarIcon: ({ focused, color, size }) => <TabIcon name={tab.icon} focused={focused} color={color} size={size} />,
            }}
          />
        ))}
        {/* not drawn in the bar, but still open by URL. Not `href: null`: in this
            expo-router a hidden tab sends anyone who opens it back to the first tab,
            and these pages stay reachable until their own tasks redirect them */}
        {hidden.map((name) => (
          <Tabs.Screen key={name} name={name} options={{ tabBarButton: NO_BUTTON }} />
        ))}
      </Tabs>
      <DawnGuide role={role} tabs={tabs} />
      {withCharacter ? <CharacterTip headerBottom={top + HEADER_FRAME_H + 24} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  side: { flex: 1, backgroundColor: colors.sidebar },
  huddle: { paddingHorizontal: 16, paddingBottom: 8, backgroundColor: colors.sidebar },
});
