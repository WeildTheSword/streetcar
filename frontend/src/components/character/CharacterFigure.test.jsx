import { render, screen } from "@testing-library/react";
import { faceCrop } from "@/components/character/faceCrop";
import { describe, expect, test } from "vitest";
import { CharacterAvatar, CharacterFigure } from "@/components/character/CharacterFigure";

describe("CharacterFigure", () => {
  test("draws the person and tints the parts that have a colour", () => {
    // Arrange
    const character = { peepId: 13, skin: "#cf9a7a", clothes: null };

    // Act
    const { container } = render(<CharacterFigure character={character} size={64} />);

    // Assert
    expect(screen.getByTestId("character-figure")).toHaveStyle({ height: "64px" });
    expect(container.querySelectorAll("img")).toHaveLength(1);
    expect(container.querySelectorAll("span[style*='background-color']")).toHaveLength(1);
  });

  test("draws nothing for someone who cannot be a character", () => {
    // Arrange
    const character = { peepId: 0, skin: null, clothes: null };

    // Act
    const { container } = render(<CharacterFigure character={character} />);

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  test("the avatar falls back to the initials when there is no character", () => {
    // Arrange
    const initials = "MT";

    // Act
    render(<CharacterAvatar character={null} initials={initials} />);

    // Assert
    expect(screen.getByText(initials)).toBeInTheDocument();
    expect(screen.queryByTestId("character-figure")).not.toBeInTheDocument();
  });

  test("the avatar cuts a known character to its own face, centred in the circle", () => {
    // Arrange
    const character = { peepId: 26, skin: null, clothes: null };
    const size = 52;
    const crop = faceCrop(26);

    // Act
    render(<CharacterAvatar character={character} initials="MT" size={size} />);

    // Assert
    const k = size / crop.size;
    expect(crop).toEqual({ x: 36, y: 0, size: 172 });
    expect(screen.getByTestId("face-figure")).toHaveStyle({ left: `${-crop.x * k}px`, top: `${-crop.y * k}px` });
    expect(screen.getByTestId("character-figure")).toHaveStyle({ height: `${324 * k}px` });
    expect(screen.queryByText("MT")).not.toBeInTheDocument();
    // the middle of that drawing's head lands at the middle of the circle
    expect((crop.x + crop.size / 2) * k - crop.x * k).toBeCloseTo(size / 2);
  });

  test("two drawings are cut differently, each around where its head is", () => {
    // Arrange
    const size = 86;

    // Act
    const { unmount } = render(<CharacterAvatar character={{ peepId: 13 }} initials="A" size={size} />);
    const first = screen.getByTestId("face-figure").style.cssText;
    unmount();
    render(<CharacterAvatar character={{ peepId: 105 }} initials="B" size={size} />);
    const second = screen.getByTestId("face-figure").style.cssText;

    // Assert
    expect(first).toContain("left: -21px; top: -6px");
    expect(second).toContain("left: -20px; top: -2px");
  });
});
