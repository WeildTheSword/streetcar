import { describe, expect, test } from "vitest";
import {
  END_MS,
  OPENING_MS,
  PERSON_W,
  REVEAL_AT,
  bezier,
  castFor,
  frameAt,
  interpolate,
} from "./openingTimeline";

const PHONE = { width: 390, height: 844 };
const at = (T) => frameAt(T, { ...PHONE, cast: castFor(PHONE.width) });

describe("the phone's opening, as a timeline", () => {
  test("the timings are the phone's: the line for 2.6 s, then the welcome for 2.07 s", () => {
    // Arrange + Act: the constants themselves

    // Assert
    expect(OPENING_MS).toBe(2626);
    expect(END_MS).toBe(OPENING_MS + 2070);
    expect(REVEAL_AT).toBe(OPENING_MS + 870);
  });

  test("the six stop where the phone's do, and those ahead are off the right of the screen", () => {
    // Arrange + Act
    const cast = castFor(390);

    // Assert
    expect(cast.filter((who) => who.stops).map((who) => [who.id, who.left])).toEqual([
      [48, -30],
      [23, 36],
      [42, 102],
      [45, 168],
      [68, 234],
      [98, 300],
    ]);
    for (const who of cast.filter((person) => !person.stops)) {
      expect(who.left).toBeGreaterThan(390);
    }
    expect(PERSON_W).toBeCloseTo(125.93, 1);
  });

  test("it opens on YOUR alone and nothing of the welcome", () => {
    // Arrange + Act
    const first = at(0);

    // Assert
    expect(first.words.map((word) => word.opacity)).toEqual(["0", "0", "0"]);
    expect(first.opening.opacity).toBe("1");
    expect(first.brand.opacity).toBe("0");
    expect(first.car.opacity).toBe("0");
    expect(first.panel.opacity).toBe("0");
  });

  test("it ends on the phone's last frame: the streetcar in place, the six level and in colour, the ways on up", () => {
    // Arrange + Act
    const last = at(END_MS);

    // Assert
    expect(last.opening.opacity).toBe("0");
    expect(last.word.opacity).toBe("0");
    expect(last.fall.opacity).toBe("0");
    expect(last.car).toEqual({ opacity: "1", transform: "translateY(0px) scaleX(1) scaleY(1)" });
    expect(last.line1).toEqual({ opacity: "1", transform: "translateX(0px)" });
    expect(last.line2).toEqual({ opacity: "1", transform: "translateX(0px)" });
    expect(last.brand).toEqual({ opacity: "1", transform: "translateY(0px)" });
    expect(last.panel).toEqual({ opacity: "1", transform: "translateY(0px)" });
    expect(last.along).toBe("translateX(0px)");
    expect(last.colour).toBe("1");
    for (const person of last.people) expect(person.transform).toBe("translateY(0px) rotate(0deg)");
  });

  test("the people are still walking just before the streetcar lands, and uncoloured", () => {
    // Arrange + Act
    const walking = at(OPENING_MS + 900);

    // Assert
    expect(walking.along).not.toBe("translateX(0px)");
    expect(walking.people.some((person) => person.transform !== "translateY(0px) rotate(0deg)")).toBe(true);
    expect(walking.colour).toBe("0");
  });

  test("the streetcar springs up over-tall from the squashed word, and the word is gone", () => {
    // Arrange + Act
    const spring = at(OPENING_MS + 1440);

    // Assert
    expect(spring.word.opacity).toBe("0");
    expect(spring.car.opacity).toBe("1");
    expect(spring.car.transform).toContain("scaleY(1.12)");
  });

  test("the curves behave as React Native's: straight lines held at both ends, a CSS cubic-bezier", () => {
    // Arrange
    const ease = bezier(0.16, 1, 0.3, 1);

    // Act + Assert
    expect(interpolate(-5, [0, 10], [1, 3])).toBe(1);
    expect(interpolate(5, [0, 10, 20], [0, 1, 0])).toBe(0.5);
    expect(interpolate(25, [0, 10, 20], [0, 1, 0])).toBe(0);
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeGreaterThan(0.9);
  });
});
