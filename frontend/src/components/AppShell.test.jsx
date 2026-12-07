import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { AppShell } from "./AppShell";
import { ChatContext, IDLE_CHAT } from "@/chat/chatContext";

vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));

const sections = [{ items: [{ icon: () => null, label: "My Account", to: "/account" }] }];
const user = { name: "Ada Test", subtitle: "Student", initials: "AT", email: "a@tulane.edu" };

const renderShell = (chat, path = "/account") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ChatContext.Provider value={chat}>
        <AppShell sections={sections} user={user} onSignOut={() => {}}>
          <p>Body</p>
        </AppShell>
      </ChatContext.Provider>
    </MemoryRouter>,
  );

describe("AppShell Messages link", () => {
  test("links to Messages with no badge when nothing is unread", () => {
    // Arrange / Act
    renderShell(IDLE_CHAT);

    // Assert
    const link = screen.getAllByRole("link", { name: /^Messages/ }).at(-1);
    expect(link).toHaveAttribute("href", "/messages");
    expect(link).toHaveTextContent(/^Messages$/);
  });

  test("shows the unread count from the live chat state, and marks the page current", () => {
    // Arrange / Act
    renderShell({ ...IDLE_CHAT, unread: 3 }, "/messages/2");

    // Assert
    const link = screen.getAllByRole("link", { name: /^Messages/ }).at(-1);
    expect(within(link).getByText("3")).toBeInTheDocument();
    expect(link).toHaveAttribute("aria-current", "page");
  });
});
