import { Redirect, Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../lib/session";
import { useChat } from "../lib/useChat";
import { useHuddle } from "../lib/useHuddle";
import { Huddle } from "./Huddle";
import { FrozenFrame } from "./crowd/FrozenFrame";
import { TabIcon } from "./TabIcon";
import { DawnGuide } from "./dawn/DawnGuide";
import { colors } from "../theme";

/* how tall the frozen frame stands in the header, pt */
const HEADER_FRAME_H = 58;

/**
 * Bottom tabs for one role. Signed-out users go to the welcome and the wrong role
 * goes back to the landing redirect, mirroring the web app's RequireAuth.
 */
export function RoleTabs({ role, tabs }) {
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
          tabBarStyle: { backgroundColor: colors.sidebar, borderTopColor: colors.hairline },
          /* every page wears the welcome's frozen frame, centred, in place of its name */
          headerTitle: () => <FrozenFrame height={HEADER_FRAME_H} />,
          headerTitleAlign: "center",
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
              tabBarBadge: tab.name === "messages" && unread > 0 ? (unread > 99 ? "99+" : unread) : undefined,
              tabBarBadgeStyle: { backgroundColor: colors.burgundy },
              tabBarIcon: ({ focused, color, size }) => <TabIcon name={tab.icon} focused={focused} color={color} size={size} />,
            }}
          />
        ))}
      </Tabs>
      <DawnGuide role={role} tabs={tabs} />
    </View>
  );
}

const styles = StyleSheet.create({
  side: { flex: 1, backgroundColor: colors.sidebar },
  huddle: { paddingHorizontal: 16, paddingBottom: 8, backgroundColor: colors.sidebar },
});
