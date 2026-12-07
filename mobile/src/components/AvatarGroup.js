import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { CharacterFigure } from "./character/CharacterFigure";
import { PEOPLE } from "./crowd/people";
import { colors } from "../theme";

/* ══ AvatarGroup ═════════════════════════════════════════
   After animate-ui's Avatar Group (a web component, so not usable here):
   overlapping round avatars, each someone's character or, without one,
   their initials, inside a white ring. Pressing one, a tap or a hold,
   lifts it by 30% of its size on a bouncy spring, and one shared tooltip
   with the name opens at once above it and glides to whichever avatar is
   pressed next. A tap leaves the name up for a moment; a hold keeps it
   while the finger is down. More people than fit end in a "+N" circle.
   Under Reduce Motion the avatar is lifted at once and the tooltip only
   fades in and out. Nothing is drawn when there is nobody to show. */

/* the lift: stiffness 300, damping 17 overshoots by about 17%, as animate-ui's */
const LIFT = 0.3;
const LIFT_SPRING = { stiffness: 300, damping: 17, mass: 1, useNativeDriver: true };
/* the tooltip gliding from one avatar to the next */
const GLIDE_SPRING = { stiffness: 400, damping: 29, mass: 1, useNativeDriver: true };
const FADE_MS = 140;
/* how long a name stays up after the finger lifts */
const LINGER_MS = 1600;
/* how much of each avatar the next one covers */
const OVERLAP = 0.3;
const RING = 2;
/* the tooltip's box, centred on an avatar; wide enough for any short name */
const TIP_W = 160;

const hasFigure = (character) => character?.peepId != null && PEOPLE.some((p) => p.id === character.peepId);

/** "Sam R.", "Sam R. and Ana P.", "Sam R., Ana P. and Jo K.", with "and 4 more" when not all are named. */
function summary(names, total) {
  const rest = total - names.length;
  const parts = rest > 0 ? [...names, `${rest} more`] : names;
  const list = parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `${total} ${total === 1 ? "classmate" : "classmates"}: ${list}`;
}

/** One person's face: their character cropped to head and shoulders, or their initials. */
function Face({ person, size }) {
  if (hasFigure(person.character)) {
    const { peepId, skin, clothes } = person.character;
    return (
      <CharacterFigure
        testID="avatar-figure"
        peepId={peepId}
        skin={skin}
        clothes={clothes}
        size={size * 1.55}
        style={{ marginTop: size * 0.06 }}
      />
    );
  }
  return <Text style={[styles.initials, { fontSize: size * 0.36 }]}>{person.initials || "?"}</Text>;
}

/** `people` as {name, initials, character}; `total` counts everyone, shown or not. */
export function AvatarGroup({ people, total, size = 28, max = 5, style }) {
  if (!people?.length) return null;
  return <Group people={people} total={Math.max(total ?? people.length, people.length)} size={size} max={max} style={style} />;
}

function Group({ people, total, size, max, style }) {
  const shown = people.slice(0, max);
  const extra = total - shown.length;
  const step = size * (1 - OVERLAP);

  const [still, setStill] = useState(true);
  const [lifts] = useState(() => Array.from({ length: max }, () => new Animated.Value(0)));
  const [tipX] = useState(() => new Animated.Value(0));
  const [tipOpacity] = useState(() => new Animated.Value(0));
  const [active, setActive] = useState(null);
  const [named, setNamed] = useState(null);
  /* what is up now, read by handlers that a timer may call after a later render */
  const up = useRef(null);
  const open = useRef(false);
  const linger = useRef(null);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setStill(v))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
      clearTimeout(linger.current);
    };
  }, []);

  const centre = (i) => i * step + size / 2;

  const lift = (i, raised) => {
    const toValue = raised ? -LIFT * size : 0;
    lifts[i].stopAnimation();
    if (still) lifts[i].setValue(toValue);
    else Animated.spring(lifts[i], { toValue, ...LIFT_SPRING }).start();
  };

  const show = (i) => {
    clearTimeout(linger.current);
    if (up.current === i) return;
    if (up.current != null) lift(up.current, false);
    lift(i, true);
    up.current = i;
    setActive(i);
    setNamed(i);
    tipX.stopAnimation();
    tipOpacity.stopAnimation();
    if (open.current && !still) {
      Animated.spring(tipX, { toValue: centre(i), ...GLIDE_SPRING }).start();
    } else {
      tipX.setValue(centre(i));
    }
    if (!open.current) {
      open.current = true;
      if (still) Animated.timing(tipOpacity, { toValue: 1, duration: FADE_MS, useNativeDriver: true }).start();
      else tipOpacity.setValue(1);
    }
  };

  const hide = () => {
    clearTimeout(linger.current);
    if (up.current != null) lift(up.current, false);
    up.current = null;
    setActive(null);
    open.current = false;
    Animated.timing(tipOpacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(({ finished }) => {
      if (finished && !open.current) setNamed(null);
    });
  };

  const release = () => {
    clearTimeout(linger.current);
    linger.current = setTimeout(hide, LINGER_MS);
  };

  const width = shown.length * step + size * OVERLAP + (extra > 0 ? step : 0);
  return (
    <View
      testID="avatar-group"
      accessibilityLabel={summary(shown.map((p) => p.name), total)}
      style={[{ width, height: size * (1 + LIFT), paddingTop: size * LIFT }, style]}
    >
      <View style={[styles.row, { height: size }]}>
        {shown.map((person, i) => (
          <Animated.View
            key={`${person.name}-${i}`}
            testID="avatar-slot"
            style={{
              position: "absolute",
              left: i * step,
              zIndex: active === i ? 2 * max : i,
              transform: [{ translateY: lifts[i] }],
            }}
          >
            <Pressable
              testID="avatar"
              accessibilityRole="button"
              accessibilityLabel={person.name}
              onPressIn={() => show(i)}
              onPressOut={release}
              onPress={() => {
                show(i);
                release();
              }}
              hitSlop={4}
              style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}
            >
              <Face person={person} size={size} />
            </Pressable>
          </Animated.View>
        ))}
        {extra > 0 && (
          <View
            testID="avatar-more"
            accessibilityLabel={`${extra} more ${extra === 1 ? "classmate" : "classmates"}`}
            style={[
              styles.circle,
              styles.more,
              { position: "absolute", left: shown.length * step, zIndex: max, width: size, height: size, borderRadius: size / 2 },
            ]}
          >
            <Text style={[styles.moreText, { fontSize: size * (extra > 99 ? 0.28 : 0.34) }]}>+{extra}</Text>
          </View>
        )}
      </View>

      {/* the one tooltip, over whichever avatar is up; the avatar's own label already says the name */}
      {named != null && (
        <Animated.View
          testID="avatar-tooltip"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.tipBox,
            { bottom: size * (1 + LIFT) + 6, opacity: tipOpacity, transform: [{ translateX: tipX }] },
          ]}
        >
          <View style={styles.tip}>
            <Text style={styles.tipText} numberOfLines={1}>
              {shown[named]?.name}
            </Text>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: "relative" },
  circle: {
    borderWidth: RING,
    borderColor: "#ffffff",
    backgroundColor: "#efece6",
    alignItems: "center",
    justifyContent: "flex-start",
    overflow: "hidden",
  },
  initials: { fontWeight: "600", color: colors.ink2, marginTop: "auto", marginBottom: "auto" },
  more: { backgroundColor: colors.hairline, justifyContent: "center" },
  moreText: { fontWeight: "600", color: colors.muted },
  tipBox: { position: "absolute", left: -TIP_W / 2, width: TIP_W, alignItems: "center", zIndex: 100 },
  tip: { backgroundColor: colors.ink, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  tipText: { color: "#ffffff", fontSize: 12, fontWeight: "600" },
});
