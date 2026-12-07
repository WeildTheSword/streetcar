import { Children, useEffect, useState } from "react";
import { AccessibilityInfo, Animated, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

/* ══ ScrollFade ══════════════════════════════════════════
   After animate-ui's ScrollFade (a web component, so not usable here):
   a scroll area of fixed height whose top and bottom edges fade into the
   card behind it, and whose items shrink a little as they reach either
   edge, so the list seems to recede at both ends. The web version also
   blurs the edges; React Native has no blur filter on iOS, so the fade
   here is gradient only. An edge shows only when there is more to scroll
   that way. Under Reduce Motion the edges still fade, being information
   (there is more) and not motion, but the items never scale. */

/* how far an item shrinks at an edge */
const EDGE_SCALE = 0.97;
/* the scale is at full by this many sizes in from an edge */
const RAMP = 1.75;

const WHITE = "rgba(255,255,255,1)";
const CLEAR = "rgba(255,255,255,0)";

/** One child, measuring itself and scaling as it nears either edge of the viewport. */
function Item({ scrollY, viewport, size, still, children }) {
  const [box, setBox] = useState(null);

  let scale = 1;
  if (!still && box && viewport > 0) {
    const centre = box.y + box.h / 2;
    const first = centre - viewport;
    const mid = (first + centre) / 2;
    /* a short viewport would cross the two ramps over; keep them in order */
    const inputRange = [first, Math.min(first + RAMP * size, mid), Math.max(centre - RAMP * size, mid), centre];
    scale = scrollY.interpolate({
      inputRange,
      outputRange: [EDGE_SCALE, 1, 1, EDGE_SCALE],
      extrapolate: "clamp",
    });
  }

  return (
    <Animated.View
      onLayout={(e) => setBox({ y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })}
      style={{ transform: [{ scale }] }}
    >
      {children}
    </Animated.View>
  );
}

/** A scroll area `height` tall (at most) with faded edges, `size` pt deep, around its children. */
export function ScrollFade({ height = 380, size = 40, children, style, testID = "scroll-fade" }) {
  const [still, setStill] = useState(null);
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);
  const [scrollY] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
    };
  }, []);

  const maxScroll = Math.max(0, content - viewport);
  const edgeOf = (opacity, colors, place, id) => (
    <Animated.View
      testID={id}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.edge, place, { height: size, opacity }]}
    >
      <LinearGradient colors={colors} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );

  return (
    <View style={style}>
      <Animated.ScrollView
        testID={testID}
        nestedScrollEnabled
        style={{ maxHeight: height }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        onLayout={(e) => setViewport(e.nativeEvent.layout.height)}
        onContentSizeChange={(_w, h) => setContent(h)}
      >
        {Children.toArray(children).map((child, i) => (
          <Item key={child.key ?? i} scrollY={scrollY} viewport={viewport} size={size} still={still !== false}>
            {child}
          </Item>
        ))}
      </Animated.ScrollView>
      {maxScroll > 0 &&
        edgeOf(scrollY.interpolate({ inputRange: [0, size], outputRange: [0, 1], extrapolate: "clamp" }), [WHITE, CLEAR], styles.top, `${testID}-top`)}
      {maxScroll > 0 &&
        edgeOf(
          scrollY.interpolate({ inputRange: [maxScroll - size, maxScroll], outputRange: [1, 0], extrapolate: "clamp" }),
          [CLEAR, WHITE],
          styles.bottom,
          `${testID}-bottom`,
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { position: "absolute", left: 0, right: 0 },
  top: { top: 0 },
  bottom: { bottom: 0 },
});
