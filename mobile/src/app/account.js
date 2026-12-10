import { useCallback, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, useCanGoBack, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AcademicView } from "../components/account/AcademicView";
import { AccountHeader } from "../components/account/AccountHeader";
import { AccountHome } from "../components/account/AccountHome";
import { ProfileView } from "../components/account/ProfileView";
import { RecordView } from "../components/account/RecordView";
import { SettingsView } from "../components/account/SettingsView";
import { ConfirmDialog } from "../components/kit";
import { api } from "../lib/api";
import { useCharacter } from "../lib/useCharacter";
import { useLoad } from "../lib/useLoad";
import { showTourAgain } from "../lib/useGuide";
import { useSession } from "../lib/session";
import { colors, radius } from "../theme";

/* the views past the first page each role has, with their titles; an advisor has no record and no academic profile */
const VIEWS = {
  STUDENT: { profile: "PROFILE.", record: "YOUR RECORD.", academic: "ACADEMIC PROFILE.", settings: "SETTINGS." },
  ADVISOR: { profile: "PROFILE.", settings: "SETTINGS." },
};

/** The view to show: `requested` when the role has it, otherwise the first page. */
const sheetView = (role, requested) => (VIEWS[role]?.[requested] ? requested : "account");

/** The first page, with the email GET /account gives; until it comes, or if it fails, the line goes without it. */
function Home(props) {
  const { data } = useLoad(api.account);
  return <AccountHome {...props} email={data?.email ?? null} />;
}

/**
 * The account sheet (S54 to S60, A45, A46), raised over the tabs by the header
 * character as a native modal. `?view=` names the page: account (the first
 * page), profile, record, academic or settings; a missing or unknown view, or
 * one the role lacks, is the first page. The rows and the back pill change the
 * view in place; the close X, a swipe down and Android back put the whole
 * sheet away. Sign out sits at the foot of every view. An alum's account is
 * their Me tab (Decision 5).
 */
export default function AccountRoute() {
  const { session, restoring, signOut } = useSession();
  const router = useRouter();
  const params = useLocalSearchParams();
  const [character] = useCharacter();
  const insets = useSafeAreaInsets();
  /* read as a hook: router.canGoBack() during render can be stale */
  const underneath = useCanGoBack();
  const [asking, setAsking] = useState(false);

  /* back to the tab below; opened with nothing below (a link), to the person's side */
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);

  if (restoring) return null;
  if (!session) return <Redirect href="/start" />;
  if (session.role === "ALUMNI") return <Redirect href="/alumni/me" />;

  const view = sheetView(session.role, params.view);
  const open = (next) => {
    if (next === "sessions") router.dismissTo("/advisor?view=sessions");
    else router.setParams({ view: next });
  };
  /* the tour comes back over the tab, so the sheet makes way for it */
  const tour = () => {
    showTourAgain(session);
    close();
  };
  const onboarding = () => router.push("/onboarding");
  /* on iOS the modal is a card below the status bar; elsewhere it fills the screen. Opened
     first, with nothing under it (from a link, or the app coming back on it), expo-router
     shows it as a full-screen card on iOS too, so it clears the status bar itself */
  const top = Platform.OS === "ios" && underneath ? 0 : insets.top;

  let body = null;
  if (view === "profile") body = <ProfileView session={session} />;
  else if (view === "record") body = <RecordView session={session} character={character} onOnboarding={onboarding} />;
  else if (view === "academic") body = <AcademicView />;
  else if (view === "settings") body = <SettingsView session={session} onTour={tour} />;

  return (
    <View style={[styles.sheet, { paddingTop: top }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
        {view === "account" ? (
          <Home
            session={session}
            character={character}
            onOpen={open}
            onChangeCharacter={() => router.push("/character?edit=1")}
            onTour={tour}
          />
        ) : (
          <>
            <AccountHeader
              title={VIEWS[session.role][view]}
              name={session.displayName}
              character={character}
              onBack={() => router.setParams({ view: "account" })}
            />
            <View style={styles.body}>{body}</View>
          </>
        )}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={close}
        hitSlop={4}
        style={[styles.close, { top: top + 12 }]}
      >
        <Ionicons name="close" size={22} color={colors.ink} />
      </Pressable>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => setAsking(true)} style={styles.signOut}>
          <Ionicons name="log-out-outline" size={20} color={colors.ink} />
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>
      <ConfirmDialog
        visible={asking}
        title="Sign out of Streetcar?"
        confirmLabel="Sign out"
        cancelLabel="Cancel"
        destructive
        onConfirm={() => {
          setAsking(false);
          signOut();
        }}
        onCancel={() => setAsking(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.surface },
  body: { paddingHorizontal: 20, paddingTop: 20 },
  close: {
    position: "absolute",
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.85)",
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  foot: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  signOut: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    minHeight: 48,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  signOutText: { fontSize: 16, fontWeight: "600", color: colors.ink },
});
