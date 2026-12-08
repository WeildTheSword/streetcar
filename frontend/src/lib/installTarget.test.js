import { describe, expect, test } from "vitest";
import { currentInstallTarget, installTarget } from "@/lib/installTarget";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1",
  iphoneFirefox:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15",
  iphoneEdge:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/125.0.2535.96 Mobile/15E148 Safari/605.1.15",
  iphoneGoogleApp:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/320.0.649545784 Mobile/15E148 Safari/604.1",
  ipadAsMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  desktopChrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  windows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
};

describe("installTarget", () => {
  test("an iPhone in Safari gets the Safari steps", () => {
    // Arrange
    const visitor = { userAgent: UA.iphoneSafari, maxTouchPoints: 5 };

    // Act
    const target = installTarget(visitor);

    // Assert
    expect(target).toBe("ios-safari");
  });

  test.each([
    ["Chrome", UA.iphoneChrome],
    ["Firefox", UA.iphoneFirefox],
    ["Edge", UA.iphoneEdge],
    ["the Google app", UA.iphoneGoogleApp],
  ])("an iPhone in %s is sent to Safari", (_, userAgent) => {
    // Arrange
    const visitor = { userAgent, maxTouchPoints: 5 };

    // Act
    const target = installTarget(visitor);

    // Assert
    expect(target).toBe("ios-other");
  });

  test("an iPad calling itself a Mac is told apart by its touch screen", () => {
    // Arrange
    const ipad = { userAgent: UA.ipadAsMac, maxTouchPoints: 5 };
    const mac = { userAgent: UA.ipadAsMac, maxTouchPoints: 0 };

    // Act
    const targets = [installTarget(ipad), installTarget(mac)];

    // Assert
    expect(targets).toEqual(["ios-safari", "desktop"]);
  });

  test("an Android phone gets the Android guide", () => {
    // Arrange
    const visitor = { userAgent: UA.android, maxTouchPoints: 5 };

    // Act
    const target = installTarget(visitor);

    // Assert
    expect(target).toBe("android");
  });

  test.each([
    ["a Mac", UA.desktopChrome],
    ["Windows", UA.windows],
    ["an empty user agent", ""],
  ])("%s is a computer", (_, userAgent) => {
    // Arrange
    const visitor = { userAgent, maxTouchPoints: 0 };

    // Act
    const target = installTarget(visitor);

    // Assert
    expect(target).toBe("desktop");
  });

  test.each([UA.iphoneSafari, UA.android, UA.desktopChrome])(
    "a visitor already opening it from the home screen is installed (%s)",
    (userAgent) => {
      // Arrange
      const visitor = { userAgent, maxTouchPoints: 5, standalone: true };

      // Act
      const target = installTarget(visitor);

      // Assert
      expect(target).toBe("installed");
    },
  );

  test("asks nothing of a visitor it is not given", () => {
    // Arrange, Act
    const target = installTarget();

    // Assert
    expect(target).toBe("desktop");
  });
});

describe("currentInstallTarget", () => {
  const win = ({ userAgent = UA.iphoneSafari, maxTouchPoints = 5, standalone, displayMode = false }) => ({
    navigator: { userAgent, maxTouchPoints, standalone },
    matchMedia: (query) => ({ matches: query === "(display-mode: standalone)" && displayMode }),
  });

  test("reads the browser's user agent and touch points", () => {
    // Arrange
    const browser = win({ userAgent: UA.ipadAsMac, maxTouchPoints: 5 });

    // Act
    const target = currentInstallTarget(browser);

    // Assert
    expect(target).toBe("ios-safari");
  });

  test.each([
    ["the standalone display mode", { displayMode: true }],
    ["iOS's navigator.standalone", { standalone: true }],
  ])("counts %s as installed", (_, setting) => {
    // Arrange
    const browser = win(setting);

    // Act
    const target = currentInstallTarget(browser);

    // Assert
    expect(target).toBe("installed");
  });
});
