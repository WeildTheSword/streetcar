import { Redirect, Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/**
 * Bottom tabs for one role. Signed-out users go to the welcome and the wrong role
 * goes back to the landing redirect, mirroring the web app's RequireAuth.
 */
export function RoleTabs({ role, tabs }) {
  const { session, restoring } = useSession();
  if (restoring) return null;
  if (!session) return <Redirect href="/start" />;
  if (session.role !== role) return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.burgundy,
        tabBarInactiveTintColor: colors.muted2,
        tabBarStyle: { backgroundColor: colors.sidebar, borderTopColor: colors.hairline },
        headerStyle: { backgroundColor: colors.sidebar },
        headerTitleStyle: { color: colors.ink, fontWeight: "600" },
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
