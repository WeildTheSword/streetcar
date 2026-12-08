import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { registerServiceWorker } from "./registerServiceWorker.js";

const fakeWindow = () => {
  const listeners = {};
  return { listeners, addEventListener: (type, fn) => (listeners[type] = fn) };
};

describe("registerServiceWorker", () => {
  it("registers the worker once the page has loaded", () => {
    // Arrange
    const register = vi.fn().mockResolvedValue({});
    const win = fakeWindow();
    // Act
    const started = registerServiceWorker({ enabled: true, nav: { serviceWorker: { register } }, win });
    win.listeners.load();
    // Assert
    expect(started).toBe(true);
    expect(register).toHaveBeenCalledWith("/service-worker.js");
  });

  it("does nothing outside a production build", () => {
    // Arrange
    const register = vi.fn();
    const win = fakeWindow();
    // Act
    const started = registerServiceWorker({ enabled: false, nav: { serviceWorker: { register } }, win });
    // Assert
    expect(started).toBe(false);
    expect(win.listeners.load).toBeUndefined();
  });

  it("does nothing in a browser without service workers", () => {
    // Arrange
    const win = fakeWindow();
    // Act
    const started = registerServiceWorker({ enabled: true, nav: {}, win });
    // Assert
    expect(started).toBe(false);
  });
});

describe("the install files", () => {
  const root = resolve(__dirname, "..");
  const pngSize = (file) => {
    const bytes = readFileSync(resolve(root, "public", file));
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  };

  it("has a manifest that opens full-screen with both icon sizes on disk", () => {
    // Arrange
    const manifest = JSON.parse(readFileSync(resolve(root, "public/manifest.json"), "utf8"));
    // Act
    const sizes = manifest.icons.map((icon) => [icon.sizes, pngSize(icon.src.slice(1)).join("x")]);
    // Assert
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(sizes).toEqual([
      ["192x192", "192x192"],
      ["512x512", "512x512"],
    ]);
  });

  it("links the manifest and the iPhone icon from index.html", () => {
    // Arrange
    const html = readFileSync(resolve(root, "index.html"), "utf8");
    // Act
    const links = [...html.matchAll(/<link rel="([^"]+)" href="([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}`);
    // Assert
    expect(links).toContain("manifest /manifest.json");
    expect(links).toContain("apple-touch-icon /apple-touch-icon.png");
    expect(pngSize("apple-touch-icon.png")).toEqual([180, 180]);
  });
});
