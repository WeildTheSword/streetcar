import { render } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { Home } from "./navIcons";

vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal()),
  useReducedMotion: () => true,
}));

describe("animated nav icons under prefers-reduced-motion", () => {
  test("stay static even when told to play", () => {
    // Arrange / Act
    const { container } = render(<Home play />);

    // Assert
    expect(container.querySelector("svg")).toHaveAttribute("data-playing", "false");
  });
});
