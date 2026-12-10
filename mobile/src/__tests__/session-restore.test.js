import { screen, waitFor } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp, savedSession } from "../testing/renderApp";

/* A relaunch restores the saved session, then asks the server once whether it is still current:
   onboarding finished on the website must not send the phone back through it. */

const PORTAL = { name: "Morgan Lee", targetRole: "Investment Banker", matchPercent: 87, adjacentPaths: [], firms: [] };

describe("restoring a saved session", () => {
  test("a student who finished onboarding elsewhere opens on My Path, and the saved copy catches up", async () => {
    // Arrange
    mockApi({
      "GET /auth/me": json({ ...STUDENT, token: undefined, onboarded: true }),
      "GET /students/morgan": json(PORTAL),
    });

    // Act
    await renderApp({ session: { ...STUDENT, onboarded: false }, url: "/" });

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/student"));
    await waitFor(async () => expect((await savedSession()).onboarded).toBe(true));
    expect((await savedSession()).token).toBe(STUDENT.token);
  });

  test("when the server cannot be reached, the saved session is kept as it was", async () => {
    // Arrange
    mockApi({});

    // Act
    await renderApp({ session: { ...STUDENT, onboarded: false }, url: "/" });

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/onboarding"));
    expect((await savedSession()).onboarded).toBe(false);
  });
});
