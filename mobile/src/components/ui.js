import {
  ActivityIndicator,
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { colors, radius } from "../theme";
import { usePress } from "./motion";
import { PastelBackground } from "./PastelBackground";

/** A scrolling page with pull-to-refresh. */
/** A page that scrolls. `scrollRef`, when given, reaches its ScrollView, so a page can scroll to a section. */
export function Screen({ children, refreshing = false, onRefresh, scrollRef }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <PastelBackground />
      <ScrollView
        ref={scrollRef}
        style={[styles.screen, { backgroundColor: "transparent" }]}
        contentContainerStyle={styles.screenContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined
        }
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Eyebrow({ children, style }) {
  return <Text style={[styles.eyebrow, style]}>{children}</Text>;
}

export function Title({ children, style }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Body({ children, style, muted, numberOfLines }) {
  return (
    <Text style={[styles.body, muted && styles.muted, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

/* a Pressable whose scale can be animated, for the press */
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A button that springs down under the finger (see motion.js). */
export function Button({ title, onPress, variant = "primary", disabled, busy, style }) {
  const secondary = variant === "secondary";
  const danger = variant === "danger";
  const { scale, onPressIn, onPressOut } = usePress();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled || busy}
      style={[
        styles.button,
        secondary && styles.buttonSecondary,
        danger && styles.buttonDanger,
        disabled && { opacity: 0.7 },
        style,
        { transform: [{ scale }] },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={secondary ? colors.ink : "#fff"} />
      ) : (
        <Text style={[styles.buttonText, secondary && { color: colors.ink }]}>{title}</Text>
      )}
    </AnimatedPressable>
  );
}

export function Field({ label, style, ...input }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted2} style={[styles.input, style]} {...input} />
    </View>
  );
}

export function ErrorText({ children }) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

/** Spinner, then error with retry, then the content. */
export function Loadable({ loading, error, data, onRetry, children }) {
  if (error && !data) {
    return (
      <Card>
        <ErrorText>{error}</ErrorText>
        <Button title="Try again" variant="secondary" onPress={onRetry} style={{ marginTop: 12 }} />
      </Card>
    );
  }
  if (loading && !data) {
    return (
      <View style={{ paddingVertical: 40, alignItems: "center" }}>
        <ActivityIndicator color={colors.ink} />
        <Body muted style={{ marginTop: 10, textAlign: "center" }}>
          Loading. The server can take up to three minutes to wake.
        </Body>
      </View>
    );
  }
  return data ? children(data) : null;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  screenContent: { padding: 16, paddingBottom: 40, gap: 12 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.hairline,
    borderWidth: 1,
    borderRadius: radius,
    padding: 16,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted2,
    marginBottom: 6,
  },
  title: { fontSize: 22, fontWeight: "700", color: colors.ink, letterSpacing: -0.3 },
  body: { fontSize: 14.5, lineHeight: 21, color: colors.ink2 },
  muted: { color: colors.muted },
  label: { fontSize: 13, fontWeight: "600", color: colors.ink2, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: radius,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.ink,
  },
  button: {
    backgroundColor: colors.ink,
    borderRadius: radius,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
  },
  buttonSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
  },
  buttonDanger: { backgroundColor: colors.danger },
  buttonText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  divider: { height: 1, backgroundColor: colors.hairline, marginVertical: 12 },
});
