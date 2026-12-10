import { useContext, useEffect, useState } from "react";
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaInsetsContext, SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme";

/** Whether Reduce Motion is on: null until the system has said. */
export function useStill() {
  const [still, setStill] = useState(null);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
    };
  }, []);
  return still;
}

function Top({ title, onClose }) {
  return (
    <>
      <View style={styles.grabber} />
      <View style={styles.top}>
        <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>
          {title ?? ""}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={4} style={styles.close}>
          <Ionicons name="close" size={20} color={colors.ink} />
        </Pressable>
      </View>
    </>
  );
}

/**
 * A sheet that slides up. `height="full"` is the system's page sheet;
 * `height="auto"` sits at the bottom, sized to its content, over a dimmed
 * backdrop that closes it when tapped. Android back and the iOS swipe down
 * both call `onClose`, as does the round X. `footer` stays pinned above the
 * home indicator. Under Reduce Motion it appears without sliding.
 */
export function Sheet({ visible, onClose, title, height = "full", children, footer }) {
  const still = useStill();
  /* the app's root provides the insets; a sheet rendered on its own (a test) has none */
  const bottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const animationType = still ? "none" : "slide";

  if (height === "auto") {
    return (
      <Modal testID="sheet" visible={visible} transparent animationType={animationType} onRequestClose={onClose}>
        <View style={styles.dock}>
          <Pressable testID="sheet-backdrop" accessible={false} onPress={onClose} style={styles.backdrop} />
          <View accessibilityViewIsModal style={[styles.card, { paddingBottom: Math.max(bottom, 16) }]}>
            <Top title={title} onClose={onClose} />
            <ScrollView style={styles.autoBody} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal testID="sheet" visible={visible} animationType={animationType} presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView edges={["bottom"]} accessibilityViewIsModal style={styles.page}>
        <Top title={title} onClose={onClose} />
        <ScrollView style={styles.pageBody} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  pageBody: { flex: 1 },
  dock: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15,16,17,0.35)" },
  card: {
    maxHeight: "90%",
    backgroundColor: colors.canvas,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  autoBody: { flexGrow: 0 },
  grabber: { alignSelf: "center", width: 36, height: 5, borderRadius: 3, marginTop: 8, backgroundColor: colors.hairlineStrong },
  top: { flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 20, paddingRight: 12, paddingTop: 4 },
  title: { flex: 1, fontSize: 17, fontWeight: "700", color: colors.ink },
  close: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.sidebar,
  },
  bodyContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.hairline },
});
