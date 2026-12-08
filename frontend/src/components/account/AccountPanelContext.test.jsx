import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigationType } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { AccountPanelProvider, useAccountPanel, ViewHeader } from "./AccountPanelContext";
import { AuthContext } from "@/auth/authContext";

vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));

function Probe() {
  const { open, close, view } = useAccountPanel();
  const { pathname, search, hash } = useLocation();
  const navigationType = useNavigationType();
  return (
    <div>
      <output data-testid="view">{String(view)}</output>
      <output data-testid="url">{`${pathname}${search}${hash}`}</output>
      <output data-testid="nav">{navigationType}</output>
      <button type="button" onClick={() => open()}>Open home</button>
      <button type="button" onClick={() => open("record")}>Open record</button>
      <button type="button" onClick={close}>Close</button>
    </div>
  );
}

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AccountPanelProvider>
        <Probe />
      </AccountPanelProvider>
    </MemoryRouter>,
  );

describe("useAccountPanel", () => {
  test.each([
    ["/student", "null"],
    ["/student?panel=account", "account"],
    ["/student?panel=profile", "profile"],
    ["/student?panel=record", "record"],
    ["/advisor?panel=academic", "academic"],
    ["/student?panel=nonsense", "null"],
  ])("on %s the view is %s", (path, view) => {
    // Arrange / Act
    renderAt(path);

    // Assert
    expect(screen.getByTestId("view")).toHaveTextContent(view);
  });

  test("open() sets panel=account and keeps the rest of the address", () => {
    // Arrange
    renderAt("/student/courses?term=202630#top");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Open home" }));

    // Assert
    expect(screen.getByTestId("view")).toHaveTextContent("account");
    expect(screen.getByTestId("url")).toHaveTextContent("/student/courses?term=202630&panel=account#top");
  });

  test("open(view) opens that view", () => {
    // Arrange
    renderAt("/student?panel=account");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Open record" }));

    // Assert
    expect(screen.getByTestId("url")).toHaveTextContent("/student?panel=record");
  });

  test("close() removes panel with replace navigation and keeps the other params", () => {
    // Arrange
    renderAt("/advisor?view=sessions&panel=profile");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    // Assert
    expect(screen.getByTestId("view")).toHaveTextContent("null");
    expect(screen.getByTestId("url")).toHaveTextContent(/^\/advisor\?view=sessions$/);
    expect(screen.getByTestId("nav")).toHaveTextContent("REPLACE");
  });

  test("close() with no panel open leaves the address alone", () => {
    // Arrange: the backdrop's click can follow Radix's own outside close.
    renderAt("/student?term=1");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    // Assert
    expect(screen.getByTestId("url")).toHaveTextContent(/^\/student\?term=1$/);
    expect(screen.getByTestId("nav")).toHaveTextContent("POP");
  });
});

describe("ViewHeader", () => {
  const renderHeader = (onBack = () => {}) =>
    render(
      <AuthContext.Provider value={{ session: { role: "STUDENT", displayName: "Ada Test", initials: "AT" } }}>
        <ViewHeader title="Profile." onBack={onBack} />
      </AuthContext.Provider>,
    );

  test("shows the back arrow, the user's name as the eyebrow and the view's title", () => {
    // Arrange / Act
    renderHeader();

    // Assert
    expect(screen.getByRole("button", { name: "Your account" })).toBeInTheDocument();
    expect(screen.getByText("Ada Test")).toHaveClass("eyebrow");
    expect(screen.getByText("Profile.")).toBeInTheDocument();
  });

  test("the back arrow calls onBack", () => {
    // Arrange
    const onBack = vi.fn();
    renderHeader(onBack);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Your account" }));

    // Assert
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
