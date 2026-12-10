import { Redirect, Tabs } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useSession } from "../lib/session";
import { useChat } from "../lib/useChat";
import { useTopInset } from "./huddle/HuddleBar";
import { FrozenFrame } from "./crowd/FrozenFrame";
import { TabIcon } from "./TabIcon";
import { DawnGuide } from "./dawn/DawnGuide";
import { CharacterTip, HeaderCharacter } from "./shell/HeaderCharacter";
import { colors } from "../theme";

/* how tall the frozen frame stands in the header, pt */
const HEADER_FRAME_H = 58;

/* the tab labels: the web's names in full, all at one size (S15); at 10 pt "Applications" fits a fifth of a 375 pt screen */
const LABEL = { fontSize: 10, fontWeight: "600" };

/* a hidden tab's place in the bar: nothing. The button alone is not enough: its wrapper keeps a
   flex share, so three hidden tabs squeezed the five real ones into 5/8 of the bar */
const NO_BUTTON = () => null;
const NO_ROOM = { display: "none" };

/* the roles whose header carries their character, which opens the account (S53, A01);
   an alum's account is their Me tab, so their header has none (Decision 5) */
const WITH_CHARACTER = ["STUDENT", "ADVISOR"];
const headerCharacter = () => <HeaderCharacter />;

/** One tab's label: its whole title on one line, the same size as the others. iOS shrank
 *  labels one by one under adjustsFontSizeToFit even where they fit, so the five came out uneven. */
function TabLabel({ color, children }) {
  return (
    <Text testID="tab-label" numberOfLines={1} style={[LABEL, { color }]}>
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
  const { unread } = useChat();
  /* the huddle under way is pinned above everything by the root layout (HuddleBar);
     while it shows it takes the status bar's space, so the header does not leave that gap again */
  const top = useTopInset();
  if (restoring) return null;
  if (!session) return <Redirect href="/start" />;
  if (session.role !== role) return <Redirect href="/" />;
  /* no character yet: that comes first (SCRUM-150) */
  if (session.hasCharacter === false) return <Redirect href="/character" />;

  const withCharacter = WITH_CHARACTER.includes(role);
  return (
    <View style={styles.side}>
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
          <Tabs.Screen key={name} name={name} options={{ tabBarButton: NO_BUTTON, tabBarItemStyle: NO_ROOM }} />
        ))}
      </Tabs>
      <DawnGuide role={role} tabs={tabs} />
      {withCharacter ? <CharacterTip headerBottom={top + HEADER_FRAME_H + 24} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  side: { flex: 1, backgroundColor: colors.sidebar },
});
