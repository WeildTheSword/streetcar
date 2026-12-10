import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { View } from "react-native";

// The measured window box of each place Dawn's tour points at, by name.
let boxes = {};
const listeners = new Set();

function publish(next) {
  boxes = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function forgetTourTargets() {
  publish({});
}

// The box of the named target, or null while it is not on screen.
export function useTourTarget(name) {
  return useSyncExternalStore(subscribe, () => boxes[name] ?? null);
}

// Wraps a place on a screen: measures it in window coordinates when it lays out, and forgets it on unmount.
export function TourTarget({ name, children, style }) {
  const ref = useRef(null);

  const measure = useCallback(() => {
    ref.current?.measureInWindow((x, y, width, height) => {
      const known = boxes[name];
      if (known && known.x === x && known.y === y && known.width === width && known.height === height) return;
      publish({ ...boxes, [name]: { x, y, width, height } });
    });
  }, [name]);

  useEffect(
    () => () => {
      if (!(name in boxes)) return;
      const { [name]: _gone, ...rest } = boxes;
      publish(rest);
    },
    [name],
  );

  return (
    <View ref={ref} collapsable={false} testID={`tour-target-${name}`} style={style} onLayout={measure}>
      {children}
    </View>
  );
}
