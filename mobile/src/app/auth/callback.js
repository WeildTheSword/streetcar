import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { colors } from "../../theme";

// On web the sign-in opens in a popup that lands here; this closes it and hands
// the address back to the window that opened it. On a phone it does nothing.
WebBrowser.maybeCompleteAuthSession();

/**
 * Where Supabase sends the browser back after Google. On Android the redirect
 * also reaches the router as a deep link, so this route opens on top of the
 * sign-in screen while signInWithProvider is still asking /auth/me who the
 * token belongs to. The token itself is read by signInWithProvider, which gets
 * the same address straight from the browser session, so this only steps back
 * out of the way: the sign-in screen underneath keeps its busy state and any
 * error, and moves on by itself once signed in. Only on a cold start, with
 * nothing behind it, does it send the user to the start instead.
 *
 * The check runs on focus rather than on mount: when this screen first mounts
 * after a push, the stack has not yet recorded it, and canGoBack still says no.
 * Focus comes once it has. The ref keeps a later refocus from acting again.
 */
export default function AuthCallback() {
  const router = useRouter();
  const handled = useRef(false);
  const [nothingBehind, setNothingBehind] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (handled.current) return;
      handled.current = true;
      if (router.canGoBack()) router.back();
      else setNothingBehind(true);
    }, [router]),
  );

  if (nothingBehind) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas }}>
      <ActivityIndicator color={colors.ink} />
    </View>
  );
}
