import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { AppShell } from "./AppShell";
import { UserRound } from "@/components/icons/navIcons";
import { advisorSections } from "@/components/advisor/advisorNav";
import { studentSections } from "@/components/student/studentNav";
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

const renderSections = (navSections, path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ChatContext.Provider value={IDLE_CHAT}>
        <AppShell sections={navSections} user={user} onSignOut={() => {}}>
          <p>Body</p>
        </AppShell>
      </ChatContext.Provider>
    </MemoryRouter>,
  );

const iconOf = (name) => screen.getAllByRole("link", { name }).at(-1).querySelector("svg");

describe("AppShell animated icons", () => {
  test.each([
    ["student", studentSections("path"), 10],
    ["advisor", advisorSections("portal"), 11],
  ])("the %s sidebar draws an animated icon for every item", (_role, navSections, count) => {
    // Arrange / Act
    renderSections(navSections, "/student");

    // Assert
    expect(document.querySelectorAll("aside nav svg[data-animated-icon]")).toHaveLength(count);
  });

  test("the alumni sidebar draws its icons", () => {
    // Arrange
    const alumni = [{ items: [{ icon: UserRound, label: "My Account", to: "/account" }] }];

    // Act
    renderSections(alumni, "/account");

    // Assert
    expect(iconOf(/^My Account/)).toHaveAttribute("data-animated-icon");
    expect(iconOf(/^Messages/)).toHaveAttribute("data-animated-icon");
  });

  test("hovering or focusing an item plays its icon, and leaving stops it", () => {
    // Arrange
    renderSections(studentSections("path"), "/");
    const link = screen.getAllByRole("link", { name: /^Courses/ }).at(-1);

    // Act / Assert
    expect(iconOf(/^Courses/)).toHaveAttribute("data-playing", "false");
    fireEvent.mouseEnter(link);
    expect(iconOf(/^Courses/)).toHaveAttribute("data-playing", "true");
    fireEvent.mouseLeave(link);
    expect(iconOf(/^Courses/)).toHaveAttribute("data-playing", "false");
    fireEvent.focus(link);
    expect(iconOf(/^Courses/)).toHaveAttribute("data-playing", "true");
  });

  test("the item for the current page plays once on arrival, then rests", () => {
    // Arrange
    vi.useFakeTimers();

    // Act
    renderSections(studentSections("courses"), "/student/courses");
    const atArrival = iconOf(/^Courses/).getAttribute("data-playing");
    act(() => vi.advanceTimersByTime(1500));

    // Assert
    expect(atArrival).toBe("true");
    expect(iconOf(/^Courses/)).toHaveAttribute("data-playing", "false");
    vi.useRealTimers();
  });
});
