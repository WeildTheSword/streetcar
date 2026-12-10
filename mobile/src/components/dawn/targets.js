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

// Every mounted target's measure, so the tour can measure them again after a scroll moved them.
const measures = new Set();
// Every mounted target's view by name, so a page can work out where one sits in its own scroll.
const views = new Map();

/** Where the named target sits in a scrolling page: its window top less the page's (`page`, a view at
 *  the scroll's top), plus how far the page is scrolled. Calls back with that y, or with null when
 *  the target is not mounted. */
export function placeOfTourTarget(name, page, scrolledY, done) {
  const view = views.get(name)?.current;
  if (!view || !page) {
    done(null);
    return;
  }
  page.measureInWindow((_px, pageTop) => view.measureInWindow((_x, y) => done(scrolledY + y - pageTop)));
}

export function measureTourTargets() {
  measures.forEach((measure) => measure());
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

  useEffect(() => {
    measures.add(measure);
    views.set(name, ref);
    return () => {
      measures.delete(measure);
      if (views.get(name) === ref) views.delete(name);
    };
  }, [measure, name]);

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
