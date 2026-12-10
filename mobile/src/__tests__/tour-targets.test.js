import { Text } from "react-native";
import { act, render, screen } from "@testing-library/react-native";

import { TourTarget, forgetTourTargets, useTourTarget } from "../components/dawn/targets";

// Jest has no layout engine: measureInWindow answers with the box each test names for a target.
const boxes = {};
beforeEach(() => {
  for (const key of Object.keys(boxes)) delete boxes[key];
  jest.spyOn(require("react-native").View.prototype, "measureInWindow").mockImplementation(function (done) {
    done(...(boxes[this.props?.testID] ?? [0, 0, 0, 0]));
  });
});
afterEach(() => jest.restoreAllMocks());

function Reader({ name }) {
  const box = useTourTarget(name);
  return <Text testID={`read-${name}`}>{box ? JSON.stringify(box) : "none"}</Text>;
}

const layout = (node) => act(async () => node.props.onLayout({ nativeEvent: { layout: {} } }));
const read = (name) => screen.getByTestId(`read-${name}`).props.children;

describe("tour targets", () => {
  test("returns the measured box once a target is laid out", async () => {
    // Arrange
    boxes["tour-target-x"] = [10, 20, 100, 50];
    await render(
      <>
        <TourTarget name="x"><Text>x</Text></TourTarget>
        <Reader name="x" />
      </>,
    );
    expect(read("x")).toBe("none");

    // Act
    await layout(screen.getByTestId("tour-target-x"));

    // Assert
    expect(JSON.parse(read("x"))).toEqual({ x: 10, y: 20, width: 100, height: 50 });
  });

  test("returns null once the target unmounts", async () => {
    // Arrange
    boxes["tour-target-x"] = [1, 2, 3, 4];
    const { rerender } = await render(
      <>
        <TourTarget name="x"><Text>x</Text></TourTarget>
        <Reader name="x" />
      </>,
    );
    await layout(screen.getByTestId("tour-target-x"));
    expect(read("x")).not.toBe("none");

    // Act
    await rerender(<Reader name="x" />);

    // Assert
    expect(read("x")).toBe("none");
  });

  test("keeps each name's own box", async () => {
    // Arrange
    boxes["tour-target-x"] = [1, 2, 3, 4];
    boxes["tour-target-y"] = [5, 6, 7, 8];
    await render(
      <>
        <TourTarget name="x"><Text>x</Text></TourTarget>
        <TourTarget name="y"><Text>y</Text></TourTarget>
        <Reader name="x" />
        <Reader name="y" />
      </>,
    );

    // Act
    await layout(screen.getByTestId("tour-target-x"));
    await layout(screen.getByTestId("tour-target-y"));

    // Assert
    expect(JSON.parse(read("x"))).toEqual({ x: 1, y: 2, width: 3, height: 4 });
    expect(JSON.parse(read("y"))).toEqual({ x: 5, y: 6, width: 7, height: 8 });
  });

  test("forgets every target when cleared", async () => {
    // Arrange
    boxes["tour-target-x"] = [1, 2, 3, 4];
    await render(
      <>
        <TourTarget name="x"><Text>x</Text></TourTarget>
        <Reader name="x" />
      </>,
    );
    await layout(screen.getByTestId("tour-target-x"));

    // Act
    await act(async () => forgetTourTargets());

    // Assert
    expect(read("x")).toBe("none");
  });
});
