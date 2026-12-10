import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton } from "../components/BackButton";
import { CharacterFigure } from "../components/character/CharacterFigure";
import { CLOTHES_SWATCHES, PEEP_IDS, SKIN_SWATCHES, randomCharacter } from "../components/character/palette";
import { Button, ErrorText } from "../components/ui";
import { useCharacter } from "../lib/useCharacter";
import { useSession } from "../lib/session";
import { markTourDue } from "../lib/useGuide";
import { markCharacterTipDue } from "../lib/characterTip";
import { colors } from "../theme";

/** Making your character (SCRUM-150): one of the street crowd's people, with
 *  a colour for their skin and their clothes. A new account comes here before
 *  anything else (index.js sends it), and starts on a person and colours
 *  chosen at random; "This is me" saves (PUT /me/character) and moves on.
 *  From Account (`?edit=1`) it opens on the saved character and goes back
 *  once saved. */
export default function CharacterScreen() {
  const { session } = useSession();
  const router = useRouter();
  const { edit } = useLocalSearchParams();
  const editing = edit === "1";
  const [character, save, error] = useCharacter();
  /* where a first visit starts, chosen once */
  const [start] = useState(randomCharacter);
  /* what has been picked here; until then the saved character, or the start */
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!session) return <Redirect href="/" />;

  const shown = choice ?? character ?? start;
  const change = (patch) => setChoice({ ...shown, ...patch });

  async function finish() {
    if (busy) return;
    setBusy(true);
    const saved = await save(shown);
    if (!saved) {
      setBusy(false);
      return;
    }
    /* a new account: Dawn's tour is due once it reaches its side (SCRUM-162) */
    if (!editing) await markTourDue(session);
    /* a new advisor lands on Today with the tip pointing at their character (A03) */
    if (!editing && session.role === "ADVISOR") await markCharacterTipDue(session);
    if (editing && router.canGoBack()) router.back();
    else router.replace("/");
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      {editing && (
        <View style={styles.top}>
          <BackButton />
        </View>
      )}
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          {editing ? "Change your character" : "Make your character"}
        </Text>
        <Text style={styles.sub}>Pick someone from the street and colour them in. This is you in Streetcar.</Text>

        <View style={styles.stage}>
          <CharacterFigure testID="character-preview" peepId={shown.peepId} skin={shown.skin} clothes={shown.clothes} size={220} />
        </View>

        <Text style={styles.label}>Person</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Person" style={styles.people}>
          {PEEP_IDS.map((id, i) => {
            const selected = id === shown.peepId;
            return (
              <Pressable
                key={id}
                testID={`person-${id}`}
                accessibilityRole="radio"
                accessibilityLabel={`Person ${i + 1}`}
                accessibilityState={{ selected }}
                onPress={() => change({ peepId: id })}
                style={[styles.person, selected && styles.personOn]}
              >
                <CharacterFigure testID={`person-${id}-figure`} peepId={id} skin={shown.skin} clothes={shown.clothes} size={60} />
              </Pressable>
            );
          })}
        </View>

        <Swatches label="Skin" testID="skin-swatches" swatches={SKIN_SWATCHES} value={shown.skin} onPick={(skin) => change({ skin })} />
        <Swatches label="Clothes" testID="clothes-swatches" swatches={CLOTHES_SWATCHES} value={shown.clothes} onPick={(clothes) => change({ clothes })} />

        <ErrorText>{error}</ErrorText>
        <View style={styles.actions}>
          <Button title="Shuffle" variant="secondary" disabled={busy} onPress={() => setChoice(randomCharacter())} style={{ flex: 1 }} />
          <Button title="This is me" busy={busy} disabled={busy} onPress={finish} style={{ flex: 2 }} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** A row of colour circles to choose one from, the first leaving the part white. */
function Swatches({ label, testID, swatches, value, onPick }) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.swatches}>
        {swatches.map((swatch) => {
          const selected = (swatch.hex ?? null) === (value ? value.toLowerCase() : null);
          return (
            <Pressable
              key={swatch.name}
              accessibilityRole="radio"
              accessibilityLabel={swatch.name}
              accessibilityState={{ selected }}
              onPress={() => onPick(swatch.hex)}
              style={[styles.ring, selected && styles.ringOn]}
            >
              <View style={[styles.swatch, { backgroundColor: swatch.hex ?? colors.surface }]}>
                {/* none: white, struck through */}
                {!swatch.hex && <View style={styles.strike} />}
              </View>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  top: { minHeight: 44, justifyContent: "center", paddingHorizontal: 24, paddingTop: 4 },
  content: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 48 },
  title: { fontSize: 30, fontWeight: "800", letterSpacing: -0.8, color: colors.ink },
  sub: { marginTop: 4, fontSize: 15, lineHeight: 21, color: colors.muted },
  stage: {
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: 18,
    paddingTop: 16,
    borderRadius: 24,
    backgroundColor: colors.sidebar,
    borderWidth: 1,
    borderColor: colors.hairline,
    overflow: "hidden",
  },
  label: { marginTop: 22, marginBottom: 10, fontSize: 11, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2 },
  people: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  person: {
    width: 58,
    height: 68,
    alignItems: "center",
    justifyContent: "flex-end",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  personOn: { borderColor: colors.burgundy },
  swatches: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  ring: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "transparent" },
  ringOn: { borderColor: colors.burgundy },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.hairlineStrong, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  strike: { width: 40, height: 1.5, backgroundColor: colors.hairlineStrong, transform: [{ rotate: "-45deg" }] },
  actions: { flexDirection: "row", gap: 10, marginTop: 20 },
});
