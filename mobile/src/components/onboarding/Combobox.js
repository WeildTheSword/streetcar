import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles as ui } from "../ui";
import { colors, radius } from "../../theme";

/** The options whose name holds the typed text anywhere, ignoring case. */
export function filterOptions(options, typed) {
  const needle = typed.trim().toLowerCase();
  if (!needle) return options;
  return options.filter((option) => option.toLowerCase().includes(needle));
}

/**
 * A dropdown a student can also type into (SCRUM-152). The field shows the
 * chosen value with a chevron; tapping it opens a sheet with a search box,
 * the options narrowed as they type, and, when what they typed is not one of
 * the options, a first row that uses it as typed.
 */
export function Combobox({ label, value, options, onChange, placeholder = "Choose one", searchPlaceholder = "Search or type your own" }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const own = typed.trim();
  /* a value typed in earlier stays in the list, ticked, when the sheet opens again */
  const all = value && !options.includes(value) ? [value, ...options] : options;
  const shown = filterOptions(all, typed);
  const exact = all.find((option) => option.toLowerCase() === own.toLowerCase());

  const show = () => {
    setTyped("");
    setOpen(true);
  };
  const close = () => setOpen(false);
  const choose = (option) => {
    onChange(option);
    setOpen(false);
  };
  /* the return key takes the exact match, or else the text as typed */
  const submit = () => {
    if (exact) choose(exact);
    else if (own) choose(own);
  };

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={ui.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        accessibilityHint="Opens a list you can search or type into"
        onPress={show}
        style={({ pressed }) => [styles.field, pressed && { backgroundColor: colors.sidebar }]}
      >
        <Text style={[styles.value, !value && { color: colors.muted2 }]} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <SafeAreaView accessibilityViewIsModal accessibilityLabel={label} style={styles.sheet}>
          <View style={styles.bar}>
            <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>{label}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={8} style={styles.close}>
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>
          <View style={styles.search}>
            <Ionicons name="search" size={16} color={colors.muted2} />
            <TextInput
              accessibilityLabel={`Search ${label}`}
              value={typed}
              onChangeText={setTyped}
              onSubmitEditing={submit}
              placeholder={searchPlaceholder}
              placeholderTextColor={colors.muted2}
              autoFocus
              autoCorrect={false}
              returnKeyType="done"
              maxLength={60}
              style={styles.input}
            />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.list}>
            {own && !exact ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Use "${own}"`}
                onPress={() => choose(own)}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              >
                <Ionicons name="add" size={18} color={colors.burgundy} />
                <Text style={[styles.optionText, { color: colors.burgundy, fontWeight: "600" }]} numberOfLines={2}>
                  {`Use "${own}"`}
                </Text>
              </Pressable>
            ) : null}
            {shown.map((option) => {
              const on = option === value;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={option}
                  accessibilityState={{ selected: on }}
                  onPress={() => choose(option)}
                  style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                >
                  <Text style={[styles.optionText, on && { fontWeight: "700" }]} numberOfLines={2}>{option}</Text>
                  {on ? <Ionicons name="checkmark" size={18} color={colors.ink} /> : null}
                </Pressable>
              );
            })}
            {!shown.length && !own ? <Text style={styles.empty}>Nothing to choose yet. Type your own.</Text> : null}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    ...ui.input,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  value: { flex: 1, fontSize: 15, color: colors.ink },
  sheet: { flex: 1, backgroundColor: colors.canvas },
  bar: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { flex: 1, fontSize: 18, fontWeight: "700", letterSpacing: -0.3, color: colors.ink },
  close: { minHeight: 44, justifyContent: "center" },
  closeText: { fontSize: 16, fontWeight: "600", color: colors.burgundy },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: radius,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, minHeight: 44, fontSize: 16, color: colors.ink },
  list: { paddingHorizontal: 20, paddingBottom: 48 },
  option: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  pressed: { backgroundColor: colors.sidebar },
  optionText: { flex: 1, fontSize: 15, color: colors.ink },
  empty: { paddingVertical: 16, fontSize: 14, color: colors.muted },
});
