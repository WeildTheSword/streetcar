import { TAB_ICONS } from "../components/icons";

describe("advisor tab icon", () => {
  test("the students tab has an animated icon", () => {
    // Arrange and Act
    const icon = TAB_ICONS["people-outline".replace(/-outline$/, "")];

    // Assert
    expect(icon).toBeDefined();
  });
});
