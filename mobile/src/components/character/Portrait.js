import { StyleSheet, Text, View } from "react-native";
import { colors } from "../../theme";
import { CharacterFigure } from "./CharacterFigure";
import { FaceFigure, bustLayout } from "./FaceFigure";
import { PICTURE_H } from "../crowd/people";

/* ══ Portrait ════════════════════════════════════════════
   One person's character as a picture: "face" is the round cut to the face
   (FaceFigure), "bust" a head-and-shoulders frame `size` wide and `height`
   tall (use a height of at least 1.12 times the size so the head is whole).
   Both clip. `ring` adds a 2 pt burgundy ring outside the frame. With no
   character the initials of the name stand in. */

const RING = 2;

function initialsOf(name) {
  return String(name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

export function Portrait({ character, name, size, height, shape = "face", ring = false, testID = "portrait" }) {
  const bust = shape === "bust";
  const h = bust ? (height ?? size) : size;
  const frame = {
    width: size + (ring ? RING * 2 : 0),
    height: h + (ring ? RING * 2 : 0),
    borderRadius: bust ? 10 : (size + (ring ? RING * 2 : 0)) / 2,
    ...(ring ? { borderWidth: RING, borderColor: colors.burgundy } : null),
  };
  let figure = null;
  if (character) {
    if (bust) {
      const { k, left, top } = bustLayout(character.peepId, size, h);
      figure = (
        <CharacterFigure
          testID={`${testID}-figure`}
          peepId={character.peepId}
          skin={character.skin}
          clothes={character.clothes}
          size={PICTURE_H * k}
          style={{ position: "absolute", left, top }}
        />
      );
    } else {
      figure = (
        <FaceFigure testID={`${testID}-figure`} peepId={character.peepId} skin={character.skin} clothes={character.clothes} size={size} />
      );
    }
  }
  return (
    <View
      accessible={name ? true : undefined}
      accessibilityRole={name ? "image" : undefined}
      accessibilityLabel={name || undefined}
      testID={testID}
      style={[styles.frame, frame]}
    >
      {figure ?? <Text style={[styles.initials, { fontSize: Math.max(11, Math.round(size * 0.36)) }]}>{initialsOf(name)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: "hidden", backgroundColor: "#efece6", alignItems: "center", justifyContent: "center" },
  initials: { fontWeight: "700", color: "#3d3a35" },
});
