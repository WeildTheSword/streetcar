import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import * as icons from "./navIcons";

const NAMES = Object.keys(icons);

// The sidebar's places and the account chip (SCRUM-209), drawn from Lucide's shapes.
const PLACES = ["BookOpen", "Briefcase", "GraduationCap", "UserCheck", "Backpack", "Sun", "Ticket", "PanelLeft"];

describe("the icons the rebuilt sidebar needs", () => {
  test.each(PLACES)("%s is an animated nav icon that plays on cue", (name) => {
    // Arrange
    const Icon = icons[name];

    // Act
    const { container } = render(<Icon play />);

    // Assert
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-animated-icon");
    expect(svg).toHaveAttribute("data-playing", "true");
  });
});

describe("animated nav icons", () => {
  test.each(NAMES)("%s renders a 24-unit svg that is at rest by default", (name) => {
    // Arrange
    const Icon = icons[name];

    // Act
    const { container } = render(<Icon className="size-[18px]" />);

    // Assert
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
    expect(svg).toHaveClass("size-[18px]");
    expect(svg).toHaveAttribute("data-playing", "false");
  });

  test.each(NAMES)("%s is marked as playing while `play` is true", (name) => {
    // Arrange
    const Icon = icons[name];

    // Act
    const { container, rerender } = render(<Icon play />);
    const playing = container.querySelector("svg").getAttribute("data-playing");
    rerender(<Icon play={false} />);

    // Assert
    expect(playing).toBe("true");
    expect(container.querySelector("svg")).toHaveAttribute("data-playing", "false");
  });
});
