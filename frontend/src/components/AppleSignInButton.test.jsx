import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AppleSignInButton } from "./AppleSignInButton";
import { takeGoogleMarker } from "@/auth/googleMarker";

const assign = vi.fn();
const AUTHORIZE =
  "https://project.supabase.test/auth/v1/authorize?provider=apple&redirect_to=" +
  encodeURIComponent("http://localhost:3000/auth/callback");

describe("AppleSignInButton", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.test");
    vi.stubGlobal("location", { origin: "http://localhost:3000", assign });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  test("renders the button, and starts nothing until it is pressed", () => {
    // Arrange
    vi.stubGlobal("fetch", vi.fn());

    // Act
    render(<AppleSignInButton />);

    // Assert
    expect(screen.getByRole("button", { name: "Continue with Apple" })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  test("pressing it leaves for Supabase with provider apple when Supabase sends the browser on", async () => {
    // Arrange
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ type: "opaqueredirect", ok: false, status: 0 }));
    const onError = vi.fn();
    render(<AppleSignInButton onError={onError} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Continue with Apple" }));

    // Assert
    await waitFor(() => expect(assign).toHaveBeenCalledWith(AUTHORIZE));
    expect(fetch).toHaveBeenCalledWith(AUTHORIZE, { redirect: "manual" });
    expect(takeGoogleMarker()).toBe(true);
    expect(onError).not.toHaveBeenCalledWith(expect.any(String));
  });

  test("when Supabase answers that Apple is not enabled, its message is handed on and the browser stays", async () => {
    // Arrange
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        type: "cors",
        ok: false,
        status: 400,
        json: () => Promise.resolve({ msg: "Unsupported provider: provider is not enabled" }),
      }),
    );
    const onError = vi.fn();
    render(<AppleSignInButton onError={onError} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Continue with Apple" }));

    // Assert
    await waitFor(() => expect(onError).toHaveBeenCalledWith("Unsupported provider: provider is not enabled"));
    expect(assign).not.toHaveBeenCalled();
    expect(takeGoogleMarker()).toBe(false);
  });

  test("renders nothing when VITE_SUPABASE_URL is not set", () => {
    // Arrange
    vi.stubEnv("VITE_SUPABASE_URL", "");

    // Act
    const { container } = render(<AppleSignInButton />);

    // Assert
    expect(container).toBeEmptyDOMElement();
  });
});
