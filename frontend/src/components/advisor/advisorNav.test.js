import { describe, expect, test } from "vitest";
import { advisorSections, advisorShellUser } from "./advisorNav";

describe("advisorSections", () => {
  test("every item links somewhere, and only the active one is marked", () => {
    // Arrange
    const active = "outcomes";

    // Act
    const all = advisorSections(active).flatMap((section) => section.items);

    // Assert
    expect(all.map((item) => item.to)).toEqual([
      "/advisor",
      "/advisor/students",
      "/advisor/alumni",
      "/advisor/trends",
      "/advisor/appointments",
      "/advisor/performance",
      "/advisor/outcomes",
      "/advisor/reports",
      "/advisor/logs",
      "/account",
    ]);
    expect(all.filter((item) => item.active).map((item) => item.label)).toEqual(["Outcomes"]);
  });
});

describe("advisorShellUser", () => {
  test("uses the session's email, and never a demo account's in place of a missing one", () => {
    // Arrange
    const withEmail = { displayName: "Dana Reyes", subtitle: "Freeman · Consultant", initials: "DR", email: "dana@tulane.edu" };
    const without = { displayName: "Dana Reyes", subtitle: "Freeman · Consultant", initials: "DR" };

    // Act
    const shown = advisorShellUser(withEmail);
    const missing = advisorShellUser(without);

    // Assert
    expect(shown.email).toBe("dana@tulane.edu");
    expect(missing.email).toBeUndefined();
  });

  test("carries only the advisor's own details, with no team logo badge", () => {
    // Arrange
    const session = { displayName: "Bill Hudlow", subtitle: "Advisor · Freeman", initials: "BH", email: "bill@tulane.edu" };

    // Act
    const user = advisorShellUser(session);

    // Assert
    expect(user).toEqual({
      name: "Bill Hudlow",
      subtitle: "Advisor · Freeman",
      initials: "BH",
      email: "bill@tulane.edu",
    });
  });
});
