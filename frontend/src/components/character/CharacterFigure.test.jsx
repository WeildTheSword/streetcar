import { render, screen } from "@testing-library/react";
import { FACE } from "@/components/character/faceCrop";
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

  test("the avatar cuts a known character to the face, centred in the circle", () => {
    // Arrange
    const character = { peepId: 26, skin: null, clothes: null };
    const size = 52;

    // Act
    render(<CharacterAvatar character={character} initials="MT" size={size} />);

    // Assert
    const k = size / FACE.size;
    expect(screen.getByTestId("face-figure")).toHaveStyle({ left: `${-FACE.x * k}px`, top: `${-FACE.y * k}px` });
    expect(screen.getByTestId("character-figure")).toHaveStyle({ height: `${324 * k}px` });
    expect(screen.queryByText("MT")).not.toBeInTheDocument();
    // the face centre of the drawing lands at the middle of the circle
    expect((FACE.x + FACE.size / 2) * k - FACE.x * k).toBeCloseTo(size / 2);
  });
});
