import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChaseStreetcar } from "../../components/dither/chaseScene";
import { OncomingStreetcar } from "../../components/dither/oncomingScene";
import { SideStreetcar } from "../../components/dither/sideScene";

/* ══ Dither lab ═══════════════════════════════════════════
   A page of its own for trying the dithered streetcar before it goes on
   the welcome screen: the picture at half the screen's height, as it would
   sit there, with the two streetcars and a few looks to switch between.
   Nothing links here; open /lab/dither directly. */

const SCENES = [
  {
    key: "chase",
    label: "Chase",
    Scene: ChaseStreetcar,
    says: "A streetcar racing down its tracks, drawn in dots",
  },
  {
    key: "side",
    label: "Side",
    Scene: SideStreetcar,
    says: "A streetcar passing, drawn in dots",
  },
  {
    key: "oncoming",
    label: "Oncoming",
    Scene: OncomingStreetcar,
    says: "A streetcar coming toward you, drawn in dots",
  },
];

/* black dots on white (the welcome's), the reference's blue on black,
   and two in the app's own colours */
const LOOKS = [
  {
    key: "print",
    label: "Print",
    front: "#000000",
    back: "#ffffff",
    page: "#ffffff",
    ink: "#0f1011",
  },
  {
    key: "blue",
    label: "Blue",
    front: "#00b3ff",
    back: "#000000",
    page: "#0c0c0c",
    ink: "#f5f5f4",
  },
  {
    key: "ink",
    label: "Ink",
    front: "#0f1011",
    back: "#fafaf9",
    page: "#fafaf9",
    ink: "#0f1011",
  },
  {
    key: "brass",
    label: "Brass",
    front: "#b8935a",
    back: "#0f1011",
    page: "#0f1011",
    ink: "#f5f5f4",
  },
];

const SIZES = [2, 3, 4];

function Choice({ options, value, onChange, label }) {
  return (
    <View style={styles.choice}>
      {options.map((option) => {
        const on = option.key === value;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${label}: ${option.label}`}
            onPress={() => onChange(option.key)}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function DitherLab() {
  const { height } = useWindowDimensions();
  const [sceneKey, setScene] = useState("side");
  const [lookKey, setLook] = useState("print");
  const [size, setSize] = useState("2");
  const { Scene, says } = SCENES.find((s) => s.key === sceneKey);
  const look = LOOKS.find((l) => l.key === lookKey);

  return (
    <SafeAreaView style={[styles.page, { backgroundColor: look.page }]}>
      {/* half the screen, as on the welcome screen */}
      <Scene
        style={{ height: height / 2, marginHorizontal: 24 }}
        colorFront={look.front}
        colorBack={look.back}
        colorPage={look.page}
        pxSize={Number(size)}
        label={says}
      />
      <Text style={[styles.title, { color: look.ink }]}>
        Welcome to Streetcar
      </Text>
      <Text style={styles.hint}>Tap to continue</Text>

      <View style={styles.controls}>
        <Choice
          label="Streetcar"
          options={SCENES}
          value={sceneKey}
          onChange={setScene}
        />
        <Choice
          label="Colours"
          options={LOOKS}
          value={lookKey}
          onChange={setLook}
        />
        <Choice
          label="Dot size"
          options={SIZES.map((n) => ({ key: String(n), label: `${n} pt` }))}
          value={size}
          onChange={setSize}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 12 },
  title: {
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 24,
  },
  hint: { fontSize: 13, color: "#8a8a85", textAlign: "center", marginTop: 8 },
  controls: { marginTop: "auto", padding: 16, gap: 10 },
  choice: { flexDirection: "row", justifyContent: "center", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#8a8a85",
  },
  chipOn: { backgroundColor: "#8a8a85" },
  chipText: { fontSize: 13, color: "#8a8a85", fontWeight: "600" },
  chipTextOn: { color: "#ffffff" },
});
