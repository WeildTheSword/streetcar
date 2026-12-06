import { Redirect, Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../lib/session";
import { FrozenFrame } from "./crowd/FrozenFrame";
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
  if (restoring) return null;
  if (!session) return <Redirect href="/start" />;
  if (session.role !== role) return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.burgundy,
        tabBarInactiveTintColor: colors.muted2,
        tabBarStyle: { backgroundColor: colors.sidebar, borderTopColor: colors.hairline },
        /* every page wears the welcome's frozen frame, centred, in place of its name */
        headerTitle: () => <FrozenFrame height={HEADER_FRAME_H} />,
        headerTitleAlign: "center",
        headerStyle: { backgroundColor: colors.sidebar, height: insets.top + HEADER_FRAME_H + 16 },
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
            tabBarIcon: ({ color, size }) => <Ionicons name={tab.icon} size={size} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
