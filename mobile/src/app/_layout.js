import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { ConnectionNotice } from "../components/ConnectionNotice";
import { HuddleBar } from "../components/huddle/HuddleBar";
import { ChatProvider } from "../lib/useChat";
import { HuddleProvider } from "../lib/useHuddle";
import { SessionProvider } from "../lib/session";
import { colors } from "../theme";

/* the screen under everything: a modal such as the account opened first (from a link, or when
   the app comes back on it) would otherwise be the stack's only screen and show as a full-screen
   card, its close buttons under the status bar */
export const unstable_settings = { anchor: "index" };

export default function RootLayout() {
  return (
    <SessionProvider>
      <ChatProvider>
      <HuddleProvider>
      <StatusBar style="dark" />
      {/* the huddle under way sits above every screen, tabs and pushed pages alike (S24, A18) */}
      <View style={styles.app}>
      <HuddleBar />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Screen name="index" />
        {/* the welcome fades in from the opening; the two screens it leads
            to slide over it, and Back slides them away */}
        <Stack.Screen name="start" options={{ animation: "fade" }} />
        <Stack.Screen name="create-account" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="onboarding" options={{ animation: "fade", gestureEnabled: false }} />
        {/* a new account cannot swipe past its character; from Account it can swipe back */}
        <Stack.Screen
          name="character"
          options={({ route }) => ({ animation: route.params?.edit === "1" ? "default" : "fade", gestureEnabled: route.params?.edit === "1" })}
        />
        <Stack.Screen name="student" />
        <Stack.Screen name="advisor" />
        {/* the account, raised over the tabs by the header character */}
        <Stack.Screen name="account" options={{ presentation: "modal" }} />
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
      </View>
      {/* drawn last, so the connection notice lies over the huddle and every screen (S27) */}
      <ConnectionNotice />
      </HuddleProvider>
      </ChatProvider>
    </SessionProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.sidebar },
});
