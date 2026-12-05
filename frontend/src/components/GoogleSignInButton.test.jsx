import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { takeGoogleMarker } from "@/auth/googleMarker";

const assign = vi.fn();

describe("GoogleSignInButton", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.test");
    vi.stubGlobal("location", { origin: "http://localhost:3000", assign });
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  test("renders the button, and starts nothing until it is pressed", () => {
    // Arrange + Act
    render(<GoogleSignInButton />);

    // Assert
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
    expect(takeGoogleMarker()).toBe(false);
  });

  test("renders nothing when VITE_SUPABASE_URL is not set", () => {
    // Arrange
    vi.stubEnv("VITE_SUPABASE_URL", "");

    // Act
    const { container } = render(<GoogleSignInButton />);

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  test("pressing it leaves for Supabase by browser navigation, asking to come back to the callback", () => {
    // Arrange
    render(<GoogleSignInButton />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    // Assert
    expect(assign).toHaveBeenCalledExactlyOnceWith(
      "https://project.supabase.test/auth/v1/authorize?provider=google&redirect_to=http%3A%2F%2Flocalhost%3A3000%2Fauth%2Fcallback",
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  test("the marker is in place before the browser leaves", () => {
    // Arrange
    let markedWhenLeaving = false;
    assign.mockImplementation(() => {
      markedWhenLeaving = takeGoogleMarker();
    });
    render(<GoogleSignInButton />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    // Assert
    expect(markedWhenLeaving).toBe(true);
  });
});
