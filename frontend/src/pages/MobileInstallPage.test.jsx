import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { MobileInstallPage } from "./MobileInstallPage";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  desktop:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
};

/* A browser: its user agent, touch points, clipboard and window width, and whether it was opened from the home screen. */
function browser({ userAgent, maxTouchPoints = 5, standalone = false, clipboard, width = 1440 } = {}) {
  vi.stubGlobal("navigator", { userAgent, maxTouchPoints, standalone: false, clipboard });
  window.matchMedia = vi.fn((query) => ({
    media: query,
    matches:
      (query === "(display-mode: standalone)" && standalone) ||
      (query === "(max-width: 767px)" && width <= 767),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/mobile"]}>
      <Routes>
        <Route path="/mobile" element={<MobileInstallPage />} />
        <Route path="/start" element={<p>The welcome</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

/* Chrome offering to install the site, as a beforeinstallprompt event */
function offerInstall(outcome = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true });
  event.prompt = vi.fn(() => Promise.resolve());
  event.userChoice = Promise.resolve({ outcome });
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
}

const steps = () => within(screen.getByRole("list")).getAllByRole("listitem").map((step) => step.textContent);

describe("MobileInstallPage", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/mobile");
  });

  afterEach(() => {
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  test("walks an iPhone in Safari through Share, Add to Home Screen and Add", () => {
    // Arrange
    browser({ userAgent: UA.iphoneSafari });

    // Act
    renderPage();

    // Assert
    expect(screen.getByText("On your phone")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Put Streetcar on your home screen.");
    expect(steps()).toEqual([
      expect.stringContaining("Tap Share in Safari's toolbar."),
      expect.stringContaining("Tap Add to Home Screen."),
      expect.stringContaining("Tap Add."),
    ]);
    expect(screen.getByText(/It opens full-screen, like an app\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue in the browser" })).toHaveAttribute("href", "/start");
  });

  test("sends an iPhone in another browser to Safari, with the Safari steps below", () => {
    // Arrange
    browser({ userAgent: UA.iphoneChrome });

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Open this page in Safari.");
    expect(screen.getByText(/only Safari can add Streetcar/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
    expect(steps()).toHaveLength(3);
  });

  test("copies the page's link and says so", async () => {
    // Arrange
    const writeText = vi.fn(() => Promise.resolve());
    browser({ userAgent: UA.iphoneChrome, clipboard: { writeText } });
    renderPage();

    // Act
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy link" })));

    // Assert
    expect(writeText).toHaveBeenCalledWith(window.location.href);
    expect(screen.getByRole("button", { name: "Link copied" })).toBeInTheDocument();
  });

  test("gives an Android phone the menu steps while Chrome offers no install", () => {
    // Arrange
    browser({ userAgent: UA.android });

    // Act
    renderPage();

    // Assert
    expect(screen.queryByRole("button", { name: "Install Streetcar" })).not.toBeInTheDocument();
    expect(steps()).toEqual([
      expect.stringContaining("Tap the menu (the three dots)."),
      expect.stringContaining("Tap Install app or Add to Home screen."),
      expect.stringContaining("Tap Install to confirm."),
    ]);
  });

  test("shows Install Streetcar once Chrome offers it, and keeps the offer", () => {
    // Arrange
    browser({ userAgent: UA.android });
    renderPage();

    // Act
    const event = offerInstall();

    // Assert
    expect(event.defaultPrevented).toBe(true);
    expect(screen.getByRole("button", { name: "Install Streetcar" })).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  test("Install Streetcar opens Chrome's prompt and, once accepted, says it is added", async () => {
    // Arrange
    browser({ userAgent: UA.android });
    renderPage();
    const event = offerInstall("accepted");

    // Act
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Install Streetcar" })));

    // Assert
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Streetcar is on your home screen.");
  });

  test("falls back to the menu steps when the prompt is dismissed", async () => {
    // Arrange
    browser({ userAgent: UA.android });
    renderPage();
    offerInstall("dismissed");

    // Act
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Install Streetcar" })));

    // Assert
    expect(screen.queryByRole("button", { name: "Install Streetcar" })).not.toBeInTheDocument();
    expect(steps()).toHaveLength(3);
  });

  test("shows a computer the QR code to scan, and the way back", () => {
    // Arrange
    browser({ userAgent: UA.desktop, maxTouchPoints: 0 });

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Open this on your phone.");
    expect(screen.getByRole("img", { name: /QR code/ })).toHaveAttribute("src", expect.stringMatching(/mobile-qr/));
    expect(screen.getByText("iPhone")).toBeInTheDocument();
    expect(screen.getByText("Android")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Streetcar/ })).toHaveAttribute("href", "/start");
  });

  test("never shows a QR code on a phone-sized screen it could not name, but both sets of steps", () => {
    // Arrange
    browser({ userAgent: UA.desktop, maxTouchPoints: 0, width: 390 });

    // Act
    renderPage();

    // Assert
    expect(screen.queryByRole("img", { name: /QR code/ })).not.toBeInTheDocument();
    const iphone = within(screen.getByRole("list", { name: "On iPhone" })).getAllByRole("listitem");
    const android = within(screen.getByRole("list", { name: "On Android" })).getAllByRole("listitem");
    expect(iphone[0]).toHaveTextContent("Tap Share in Safari's toolbar.");
    expect(android[0]).toHaveTextContent("Tap the menu (the three dots).");
    expect(screen.getByRole("heading", { name: "On iPhone" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "On Android" })).toBeInTheDocument();
  });

  test("keeps the QR code on a wide screen", () => {
    // Arrange
    browser({ userAgent: UA.desktop, maxTouchPoints: 0, width: 1024 });

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("img", { name: /QR code/ })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "On iPhone" })).not.toBeInTheDocument();
  });

  test("sends a visitor who opened it from the home screen on to the welcome", () => {
    // Arrange
    browser({ userAgent: UA.iphoneSafari, standalone: true });

    // Act
    renderPage();

    // Assert
    expect(screen.getByText("The welcome")).toBeInTheDocument();
  });

  test("writes no emoji, exclamation points or long dashes", () => {
    // Arrange
    const texts = [];

    // Act
    const visitors = [...Object.values(UA).map((userAgent) => ({ userAgent })), { userAgent: UA.desktop, width: 390 }];
    for (const visitor of visitors) {
      browser(visitor);
      const { container, unmount } = renderPage();
      texts.push(container.textContent);
      unmount();
    }

    // Assert
    expect(texts.join(" ")).not.toMatch(/[!–—\p{Extended_Pictographic}]/u);
  });
});
