import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Crowd } from "../components/crowd";
import { TextRoll } from "../components/TextRoll";
import { Button, ErrorText, Field } from "../components/ui";
import {
  APPLE_SIGN_IN_ENABLED,
  GOOGLE_SIGN_IN_ENABLED,
} from "../lib/googleSignIn";
import { useSession } from "../lib/session";
import { colors } from "../theme";

const DEMO = [
  { label: "Student demo", email: "morgan@tulane.edu" },
  { label: "Advisor demo", email: "bill.hudlow@tulane.edu" },
];

/* the ways in through another account, each shown only when the app
   knows where Supabase is */
const SOCIAL = [
  {
    provider: "google",
    name: "Google",
    icon: "google",
    size: 18,
    on: GOOGLE_SIGN_IN_ENABLED,
  },
  {
    provider: "apple",
    name: "Apple",
    icon: "apple",
    size: 21,
    on: APPLE_SIGN_IN_ENABLED,
  },
].filter((way) => way.on);

/* The entrance: the headline comes in alone in the middle of the screen
   and rolls once, then the form rises in under it, lifting the headline
   to its place above the form. The crowd walks by along the bottom all
   the while, small enough, head to shoe, to stay out of the form's way. */
/* the headline's first roll is done by about 1.3 s (TextRoll waits
   0.6 s, then each letter rolls for 0.45 s, the outer ones up to 0.2 s
   after the centre), so the card waits for it before coming in */
const HOLD_MS = 1900;
const ENTER_MS = 750;
/* how tall each walker's picture is, head to hem, in pt: the legs below
   it add about as much again, so a whole person (some 145 pt, the
   farthest walking up to 45 pt higher) fits under the card */
const CROWD_PICTURE = 90;
/* the brand's ease-out */
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/** Sign-in, kept to the form, with the crowd walking by underneath it. */
export default function SignIn() {
  const { session, signIn, signInWithProvider } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  /* the crowd steps aside while typing: on Android the keyboard shrinks
     the window, which would bring the walkers up over the form */
  const [typing, setTyping] = useState(false);
  /* 0 while the headline stands alone, 1 once the form is in */
  const [reveal] = useState(() => new Animated.Value(0));
  /* where the headline sits in the finished layout, and the height it
     sits in, to work out how far down the middle of the screen is */
  const [frame, setFrame] = useState({ height: 0, headline: null });
  /* the form takes touches and is read aloud only once it can be seen;
     before that a tap would land on a button nobody can see */
  const [revealed, setRevealed] = useState(false);
  /* once the entrance has begun its start point stays put, so a layout
     change mid-way (the keyboard, a rotation) cannot make it jump */
  const started = useRef(false);
  /* busy is state and only disables the buttons from the next render, so
     two taps in one frame are stopped here instead */
  const inFlight = useRef(false);
  /* which button is signing in, to show it working */
  const [pending, setPending] = useState(null);

  useEffect(() => {
    let alive = true;
    let enter;
    let shown;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (!alive) return;
        started.current = true;
        if (still) {
          reveal.setValue(1);
          setRevealed(true);
          return;
        }
        /* the form is visible from 40% of the way in (formShow below) */
        shown = setTimeout(() => setRevealed(true), HOLD_MS + ENTER_MS * 0.4);
        enter = Animated.timing(reveal, {
          toValue: 1,
          delay: HOLD_MS,
          duration: ENTER_MS,
          easing: EASE_OUT,
          useNativeDriver: true,
        });
        enter.start();
      });
    return () => {
      alive = false;
      clearTimeout(shown);
      enter?.stop();
    };
  }, [reveal]);

  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () =>
      setTyping(true),
    );
    const hidden = Keyboard.addListener("keyboardDidHide", () =>
      setTyping(false),
    );
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  if (session) return <Redirect href="/" />;

  /* the headline starts in the middle of the screen, and the form a
     little low, both moving to where the layout puts them */
  const measured = frame.height > 0 && frame.headline !== null;
  const centre = measured
    ? frame.height / 2 - (frame.headline.y + frame.headline.height / 2)
    : 0;
  const headlineMove = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [centre, 0],
  });
  const formMove = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });
  const formScale = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [0.97, 1],
  });
  const formShow = reveal.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 0, 1],
  });

  /* Google or Apple, through Supabase in the system browser */
  async function social(provider) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setPending(provider);
    setError(null);
    try {
      /* false when the person closes the provider's page: nothing to say */
      await signInWithProvider(provider);
    } catch (e) {
      setError(e.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
      setPending(null);
    }
  }

  async function submit(nextEmail = email, nextPassword = password) {
    if (!nextEmail.trim() || !nextPassword) {
      setError("Enter your email and password.");
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await signIn(nextEmail, nextPassword);
    } catch (e) {
      setError(e.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* behind the form, along the bottom: people walking by */}
      {!typing && (
        <View pointerEvents="none" style={styles.crowd}>
          <Crowd count={11} height={CROWD_PICTURE} style={{ flex: 1 }} />
        </View>
      )}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          onLayout={(e) => {
            if (started.current && measured) return;
            const { height } = e.nativeEvent.layout;
            setFrame((f) => (f.height === height ? f : { ...f, height }));
          }}
        >
          <Animated.View
            onLayout={(e) => {
              if (started.current && measured) return;
              const { y, height } = e.nativeEvent.layout;
              setFrame((f) => ({ ...f, headline: { y, height } }));
            }}
            /* hidden until measured, so it is never seen in its finished
               place before it is moved to the middle */
            style={{
              opacity: measured || revealed ? 1 : 0,
              transform: [{ translateY: headlineMove }],
            }}
          >
            <TextRoll
              lines={["Your career", "starts today"]}
              style={styles.headline}
            />
          </Animated.View>

          <Animated.View
            testID="sign-in-form"
            pointerEvents={revealed ? "auto" : "none"}
            accessibilityElementsHidden={!revealed}
            importantForAccessibility={
              revealed ? "auto" : "no-hide-descendants"
            }
            style={{
              opacity: formShow,
              transform: [{ translateY: formMove }, { scale: formScale }],
            }}
          >
            {/* the form as one card, after Watermelon's swap-form: the ways
                in on a white sheet, and the demo accounts on a grey strip
                beneath it */}
            <View style={styles.card}>
              <View style={styles.sheet}>
                {SOCIAL.length > 0 && (
                  <>
                    <View style={styles.socials}>
                      {SOCIAL.map((way) => (
                        <Pressable
                          key={way.provider}
                          accessibilityRole="button"
                          accessibilityLabel={`Continue with ${way.name}`}
                          disabled={busy}
                          onPress={() => social(way.provider)}
                          style={({ pressed }) => [
                            styles.social,
                            pressed && { backgroundColor: colors.sidebar },
                          ]}
                        >
                          {pending === way.provider ? (
                            <ActivityIndicator color={colors.ink} />
                          ) : (
                            <FontAwesome
                              name={way.icon}
                              size={way.size}
                              color={colors.ink}
                            />
                          )}
                          <Text style={styles.socialText}>
                            Continue with {way.name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <View style={styles.or} accessible={false}>
                      <View style={styles.rule} />
                      <Text style={styles.orText}>OR</Text>
                      <View style={styles.rule} />
                    </View>
                  </>
                )}

                <Field
                  label="Email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@tulane.edu"
                  autoCapitalize="none"
                  editable={!busy}
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="username"
                  style={styles.input}
                />
                <Field
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  secureTextEntry
                  editable={!busy}
                  textContentType="password"
                  onSubmitEditing={() => submit()}
                  style={styles.input}
                />
                <ErrorText>{error}</ErrorText>
                <Button
                  title="Sign in"
                  onPress={() => submit()}
                  busy={busy}
                  style={styles.submit}
                />
              </View>

              {/* the demo accounts as two quiet links, not two more buttons */}
              <View style={styles.demo}>
                <Text style={styles.demoLabel}>Try a demo:</Text>
                {DEMO.map((account) => (
                  <Pressable
                    key={account.email}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={account.label}
                    hitSlop={8}
                    onPress={() => {
                      setEmail(account.email);
                      setPassword("streetcar");
                      submit(account.email, "streetcar");
                    }}
                  >
                    <Text style={styles.demoLink}>
                      {account.label.replace(" demo", "")}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
    paddingBottom: 200,
  },
  headline: { marginBottom: 28 },
  /* the nearest feet a little above the bottom edge, and tall enough
     that the highest-walking head (power2.in puts a few about 45 pt over
     the nearest, whose heads are about 145 pt up) still clears the top */
  crowd: { position: "absolute", left: 0, right: 0, bottom: 16, height: 240 },
  /* the swap-form's two layers: a grey card, and a white sheet in it
     that stops short of the bottom to leave the footer strip */
  card: {
    backgroundColor: "#f6f5fa",
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: "#e6e6ef",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderBottomWidth: 1.2,
    borderColor: "#e6e6ef",
    padding: 20,
    paddingBottom: 24,
  },
  socials: { gap: 10 },
  social: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 12,
    borderWidth: 1.2,
    borderColor: "#e7e7e7",
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  socialText: { fontSize: 15, fontWeight: "500", color: colors.ink },
  or: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 18,
  },
  rule: { flex: 1, height: 1, backgroundColor: "#ecebee" },
  orText: { fontSize: 12, color: colors.muted2, letterSpacing: 1 },
  input: { borderColor: "#e7e7e7", borderRadius: 12 },
  submit: { marginTop: 8, borderRadius: 12 },
  demo: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 14,
    paddingVertical: 14,
  },
  demoLabel: { fontSize: 13, color: colors.muted2 },
  demoLink: { fontSize: 13, fontWeight: "600", color: colors.burgundy },
});
