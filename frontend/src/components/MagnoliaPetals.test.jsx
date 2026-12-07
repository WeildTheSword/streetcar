import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { MagnoliaPetals } from "./MagnoliaPetals";

function reducedMotion(matches) {
  window.matchMedia = vi.fn().mockReturnValue({ matches });
}

describe("MagnoliaPetals", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete window.matchMedia;
  });

  test("renders a decorative layer of petals", () => {
    // Arrange
    reducedMotion(false);

    // Act
    render(<MagnoliaPetals />);

    // Assert
    const layer = screen.getByTestId("magnolia-petals");
    expect(layer).toHaveAttribute("aria-hidden", "true");
    expect(layer.querySelectorAll("svg").length).toBeGreaterThanOrEqual(24);
  });

  test("renders nothing when the visitor asks for reduced motion", () => {
    // Arrange
    reducedMotion(true);

    // Act
    render(<MagnoliaPetals />);

    // Assert
    expect(screen.queryByTestId("magnolia-petals")).not.toBeInTheDocument();
  });

  test("stops listening to the scroll when it unmounts", () => {
    // Arrange
    reducedMotion(false);
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const { unmount } = render(<MagnoliaPetals />);
    const [, handler, options] = add.mock.calls.find(([type]) => type === "scroll");

    // Act
    unmount();

    // Assert
    expect(options).toMatchObject({ passive: true });
    expect(remove).toHaveBeenCalledWith("scroll", handler);
  });

  test("sits to the right of the sidebar, not over it", () => {
    // Arrange
    reducedMotion(false);

    // Act
    render(<MagnoliaPetals />);

    // Assert
    const layer = screen.getByTestId("magnolia-petals");
    expect(layer.className).toContain("left-[240px]");
    expect(layer.className).not.toContain("inset-0");
  });

  test("moves petals with transforms only, and puts no filter on the layer", () => {
    // Arrange
    reducedMotion(false);

    // Act
    render(<MagnoliaPetals />);

    // Assert
    const layer = screen.getByTestId("magnolia-petals");
    const petal = layer.querySelector("span.absolute");
    expect(layer.style.filter).toBe("");
    expect(petal.style.transform).toMatch(/translate\(.*\) rotate\(/);
    expect(petal.style.top).toBe("");
    expect(petal.style.left).toBe("");
    expect(petal.className).toContain("will-change-transform");
    expect(layer.querySelector("feDropShadow")).not.toBeNull();
  });

  test("stops drawing while the tab is hidden and resumes when it is shown", () => {
    // Arrange
    reducedMotion(false);
    const frames = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => frames.push(callback));
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    render(<MagnoliaPetals />);
    const hidden = vi.spyOn(document, "hidden", "get");

    // Act
    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    const whileHidden = frames.length;
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));

    // Assert
    expect(frames.length).toBe(whileHidden + 1);
  });
});
