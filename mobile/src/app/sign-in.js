import { useEffect, useRef, useState } from "react";
import {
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
import { HeadlineOpening } from "../components/HeadlineOpening";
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

/* The entrance: the headline has the screen to itself, a little larger,
   while HeadlineOpening plays it word by word. Once TODAY. has landed the
   form rises in under it, lifting the headline to its place above the
   form, and the crowd comes up from below. Nobody walks by before that. */
const ENTER_MS = 750;
/* how much larger the headline stands while it is alone */
const ALONE_SCALE = 1.12;
/* where the crowd stands, pt from its resting place, as it comes in and
   once it is in */
const CROWD_FROM = 260;
const CROWD_TO = 60;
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
  /* the crowd is not there at all until the headline has finished */
  const [crowdIn, setCrowdIn] = useState(false);
  /* the entrance under way, and the timer that shows the form, to stop
     both if the screen goes before they finish */
  const entering = useRef(null);
  /* once the entrance has begun its start point stays put, so a layout
     change mid-way (the keyboard, a rotation) cannot make it jump */
  const started = useRef(false);
  /* busy is state and only disables the buttons from the next render, so
     two taps in one frame are stopped here instead */
  const inFlight = useRef(false);
  /* which button is signing in, to show it working */
  const [pending, setPending] = useState(null);

  /* stop the entrance if the screen goes mid-way */
  useEffect(
    () => () => {
      clearTimeout(entering.current?.shown);
      entering.current?.enter.stop();
    },
    [],
  );

  /* the headline has finished: bring in the form and the crowd, at once
     under Reduce Motion */
  function enter({ still }) {
    started.current = true;
    setCrowdIn(true);
    if (still) {
      reveal.setValue(1);
      setRevealed(true);
      return;
    }
    /* the form is visible from 40% of the way in (formShow below) */
    const shown = setTimeout(() => setRevealed(true), ENTER_MS * 0.4);
    const anim = Animated.timing(reveal, {
      toValue: 1,
      duration: ENTER_MS,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    entering.current = { shown, enter: anim };
    anim.start();
  }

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
  const headlineScale = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [ALONE_SCALE, 1],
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
  const crowdMove = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [CROWD_FROM, CROWD_TO],
  });
  const crowdShow = reveal.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 1, 1],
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
      {crowdIn && !typing && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.crowd,
            { opacity: crowdShow, transform: [{ translateY: crowdMove }] },
          ]}
        >
          <Crowd count={11} height={260} style={{ flex: 1 }} />
        </Animated.View>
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
              transform: [
                { translateY: headlineMove },
                { scale: headlineScale },
              ],
            }}
          >
            <HeadlineOpening onDone={enter} style={styles.headline} />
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
  /* tall enough that the highest-walking head (power2.in puts a few up
     about 120 pt) still clears the top of the strip */
  crowd: { position: "absolute", left: 0, right: 0, bottom: 0, height: 390 },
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
