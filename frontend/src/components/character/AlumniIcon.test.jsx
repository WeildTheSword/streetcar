import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { AlumniIcon } from "@/components/character/AlumniIcon";
import { fallbackPeep } from "@/components/character/fallbackPeep";
import { PEEP_IDS } from "@/components/character/palette";

describe("AlumniIcon", () => {
  test("is a round picture labelled with the alumnus's name, tinted with their colours", () => {
    // Arrange
    const character = { peepId: 20, skin: "#e3b394", clothes: "#bfddf3" };

    // Act
    const { container } = render(<AlumniIcon name="David Chen" id={7} character={character} size={36} />);

    // Assert
    const icon = screen.getByRole("img", { name: "David Chen" });
    expect(icon).toHaveStyle({ width: "36px", height: "36px" });
    expect(icon.className).toContain("rounded-full");
    expect(container.querySelectorAll("span[style*='background-color']")).toHaveLength(2);
    expect(screen.getByTestId("face-figure")).toHaveStyle({ left: `${(-50 * 36) / 156}px`, top: `${(-18 * 36) / 156}px` });
  });

  test("with no character it draws the same untinted drawing every time", () => {
    // Arrange
    const first = render(<AlumniIcon name="Sarah Goldberg" id={12} character={null} />);
    const firstSrc = first.container.querySelector("img").getAttribute("src");
    first.unmount();

    // Act
    const second = render(<AlumniIcon name="Sarah Goldberg" id={12} character={null} />);

    // Assert
    expect(second.container.querySelector("img")).toHaveAttribute("src", firstSrc);
    expect(second.container.querySelectorAll("span[style*='background-color']")).toHaveLength(0);
    expect(PEEP_IDS).toContain(fallbackPeep(12, "Sarah Goldberg"));
  });

  test("picks the fallback from the id, or from the name when there is no id", () => {
    // Arrange
    const byId = fallbackPeep(3, "Anyone");

    // Act
    const sameId = fallbackPeep(3, "Someone Else");
    const byName = fallbackPeep(undefined, "Anna Chen");

    // Assert
    expect(sameId).toBe(byId);
    expect(byName).toBe(fallbackPeep(null, "Anna Chen"));
    expect(PEEP_IDS).toContain(byName);
  });
});
