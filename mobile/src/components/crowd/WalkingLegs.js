import { Animated, View } from "react-native";
import { STROKE, THIGH, legParts } from "./legs";

/* ══ Walking legs ═════════════════════════════════════════
   A walker from the hem down, drawn with plain views from the boxes in
   legs.js, `scale` points to a picture pixel. Each leg is two joints:
   the hip, a point the thigh hangs from, and the knee, a point at the
   bottom of the thigh, nested in it, that the shin and shoe hang from.
   Each joint turns about itself (it has no size, so its top is the
   point), on the native thread, by the angles the walk cycle reads off
   the stride. Without `legs` (Reduce Motion) both stand straight.

   Drawn back to front: the leg behind, the seat of the trousers, the leg
   in front, and a skirt over both. */

/** One of the boxes from legs.js, as a view. */
function Part({ part, fill, scale }) {
  const side = (name) => (part.open.includes(name) ? 0 : STROKE * scale);
  const [tl, tr, br, bl] = part.r.map((r) => r * scale);
  return (
    <View
      style={{
        position: "absolute",
        left: part.x * scale,
        top: part.y * scale,
        width: part.w * scale,
        height: part.h * scale,
        backgroundColor: fill,
        borderColor: "#000",
        borderTopWidth: side("top"),
        borderRightWidth: side("right"),
        borderBottomWidth: side("bottom"),
        borderLeftWidth: side("left"),
        borderTopLeftRadius: tl,
        borderTopRightRadius: tr,
        borderBottomRightRadius: br,
        borderBottomLeftRadius: bl,
      }}
    />
  );
}

/** A box that is skewed about the middle of its top, like a skirt's halves; a plain one otherwise. */
export function Panel({ part, scale }) {
  if (!part.skew) return <Part part={part} fill={part.fill} scale={scale} />;
  return (
    <View
      style={{
        position: "absolute",
        left: part.x * scale,
        top: part.y * scale,
        width: part.w * scale,
        height: part.h * scale,
        transformOrigin: "top",
        transform: [{ skewX: `${part.skew}deg` }],
      }}
    >
      <Part part={{ ...part, x: 0, y: 0 }} fill={part.fill} scale={scale} />
    </View>
  );
}

/** A leg hanging from `hip`, its thigh and knee turned by `turn` when walking. */
function Leg({ figure, hip, scale, turn }) {
  const parts = legParts(figure);
  return (
    <Animated.View
      testID="walker-leg"
      style={[
        { position: "absolute", left: hip.x * scale, top: hip.y * scale, width: 0, height: 0, transformOrigin: "top" },
        turn && { transform: [{ rotate: turn.thigh }] },
      ]}
    >
      <Part part={parts.thigh} fill={figure.ink} scale={scale} />
      {parts.shorts && <Part part={parts.shorts} fill="#fff" scale={scale} />}
      <Animated.View
        testID="walker-knee"
        style={[
          { position: "absolute", left: 0, top: THIGH * scale, width: 0, height: 0, transformOrigin: "top" },
          turn && { transform: [{ rotate: turn.knee }] },
        ]}
      >
        <Part part={parts.shin} fill={figure.ink} scale={scale} />
        <Part part={parts.shoe} fill="#000" scale={scale} />
      </Animated.View>
    </Animated.View>
  );
}

/** `figure` (from figureOf) from the hem down; `legs` turns each leg, the one behind first. */
export function WalkingLegs({ figure, scale, legs }) {
  return (
    <>
      <Leg figure={figure} hip={figure.hips[0]} scale={scale} turn={legs?.[0]} />
      {figure.pelvis && <Panel part={figure.pelvis} scale={scale} />}
      <Leg figure={figure} hip={figure.hips[1]} scale={scale} turn={legs?.[1]} />
      {figure.skirt?.map((part, i) => <Panel key={i} part={part} scale={scale} />)}
    </>
  );
}
