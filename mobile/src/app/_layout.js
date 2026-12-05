import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SessionProvider } from "../lib/session";
import { colors } from "../theme";

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" />
        {/* from the welcome, sign-in fades up in place rather than sliding over */}
        <Stack.Screen name="sign-in" options={{ animation: "fade" }} />
        <Stack.Screen name="student" />
        <Stack.Screen name="advisor" />
        <Stack.Screen
          name="profile/[id]"
          options={{
            headerShown: true,
            presentation: "modal",
            title: "Profile",
            headerTintColor: colors.ink,
            headerStyle: { backgroundColor: colors.sidebar },
          }}
        />
      </Stack>
    </SessionProvider>
  );
}
