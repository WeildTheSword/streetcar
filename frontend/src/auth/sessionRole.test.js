import { describe, expect, test } from "vitest";
import { sessionRole } from "./sessionRole";

const jwtWithRole = (role) => `e30.${btoa(JSON.stringify({ sub: "1", role })).replace(/=+$/, "")}.signature`;

describe("sessionRole", () => {
  test.each(["STUDENT", "ADVISOR", "ALUMNI"])("gives the session's role, %s, whatever its token claims", (kept) => {
    // Arrange
    const session = { token: jwtWithRole("authenticated"), role: kept };

    // Act
    const role = sessionRole(session);

    // Assert
    expect(role).toBe(kept);
  });

  test("gives an offline label session the role it was given", () => {
    // Arrange
    const session = { token: "demo-bill-hudlow", role: "ADVISOR" };

    // Act
    const role = sessionRole(session);

    // Assert
    expect(role).toBe("ADVISOR");
  });

  test("no session has no role", () => {
    // Arrange
    const session = null;

    // Act
    const role = sessionRole(session);

    // Assert
    expect(role).toBeNull();
  });
});
