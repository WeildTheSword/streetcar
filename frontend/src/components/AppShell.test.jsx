import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { useEffect } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { AppShell, useMessagesNavCounts } from "./AppShell";
import { advisorSections } from "@/components/advisor/advisorNav";
import { alumniSections } from "@/components/alumni/alumniNav";
import { studentSections } from "@/components/student/studentNav";
import { ConnectionNotice } from "@/components/ConnectionNotice";
import { AuthContext } from "@/auth/authContext";
import { ChatContext, IDLE_CHAT } from "@/chat/chatContext";
import { fetchHuddle } from "@/services/huddleService";
import { resetConnectionStatus, setLive } from "@/services/connectionStatus";

vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));

const user = { name: "Ada Test", subtitle: "Student", initials: "AT", email: "a@tulane.edu" };

const convo = (id, role, unreadCount = 0) => ({ id, other: { userId: id, name: `P${id}`, role }, unreadCount });

// A student with four alumni threads (one unread) and one advisor thread.
const STUDENT_CHAT = {
  ...IDLE_CHAT,
  conversations: [
    convo(1, "ALUMNI", 1),
    convo(2, "ALUMNI"),
    convo(3, "ALUMNI"),
    convo(4, "ALUMNI"),
    convo(5, "ADVISOR"),
  ],
  unread: 1,
};

const renderShell = (sections, { path = "/", chat = IDLE_CHAT, session = null } = {}) =>
  render(
    <AuthContext.Provider value={{ session }}>
      <MemoryRouter initialEntries={[path]}>
        <ChatContext.Provider value={chat}>
          <AppShell sections={sections} user={user} onSignOut={() => {}}>
            <p>Body</p>
          </AppShell>
        </ChatContext.Provider>
      </MemoryRouter>
    </AuthContext.Provider>,
  );

const sidebar = () => within(screen.getByRole("complementary"));
const linkTo = (href) => sidebar().getAllByRole("link").find((a) => a.getAttribute("href") === href);
const linkLabels = () => sidebar().getAllByRole("link").map((a) => a.textContent);
const iconOf = (name) => sidebar().getByRole("link", { name }).querySelector("svg");

describe("AppShell student sidebar", () => {
  test("five places in order, no group labels, the account chip at the foot", () => {
    // Arrange / Act
    renderShell(studentSections("path"), { path: "/student" });

    // Assert
    expect(linkLabels()).toEqual(["My Path", "Courses", "Messages", "Resume", "Applications"]);
    expect(document.querySelectorAll("aside .eyebrow")).toHaveLength(0);
    expect(sidebar().getByRole("button", { name: /Ada Test/ })).toBeInTheDocument();
  });

  test("Alumni and Advisors are not rendered away from Messages", () => {
    // Arrange / Act
    renderShell(studentSections("path"), { path: "/student", chat: STUDENT_CHAT });

    // Assert
    expect(linkTo("/messages/alumni")).toBeUndefined();
    expect(linkTo("/messages/advisors")).toBeUndefined();
  });

  test.each(["/messages", "/messages/alumni", "/messages/7?in=alumni"])(
    "on %s, Alumni and Advisors sit under Messages with their counts",
    (path) => {
      // Arrange / Act
      renderShell(studentSections("messages"), { path, chat: STUDENT_CHAT });

      // Assert
      const alumni = linkTo("/messages/alumni");
      const advisors = linkTo("/messages/advisors");
      expect(alumni).toHaveTextContent(/^Alumni\s*4\s*1$/);
      expect(advisors).toHaveTextContent(/^Advisors\s*1$/);
      expect(within(alumni).getByText("1")).toHaveClass("bg-burgundy");
      const group = alumni.parentElement;
      expect(group).toBe(advisors.parentElement);
      expect(group).toHaveClass("border-l");
      expect(group.previousElementSibling).toBe(linkTo("/messages"));
    },
  );

  test("the filtered sub-item has the surface pill and is the current page", () => {
    // Arrange / Act
    renderShell(studentSections("messages"), { path: "/messages/7?in=alumni", chat: STUDENT_CHAT });

    // Assert
    expect(linkTo("/messages/alumni")).toHaveClass("bg-surface");
    expect(linkTo("/messages/alumni")).toHaveAttribute("aria-current", "page");
    expect(linkTo("/messages/advisors")).not.toHaveAttribute("aria-current");
  });

  test("a page that marks nothing still opens Messages while on /messages", () => {
    // Arrange: the messages page clears every item's active flag.
    const sections = studentSections("path").map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, active: false })) }));

    // Act
    renderShell(sections, { path: "/messages/advisors", chat: STUDENT_CHAT });

    // Assert
    expect(linkTo("/messages")).toHaveAttribute("aria-current", "page");
    expect(linkTo("/messages/advisors")).toHaveAttribute("aria-current", "page");
  });

  test("on a narrow screen the sub-items flow inline after Messages in the top bar", () => {
    // Arrange / Act
    renderShell(studentSections("messages"), { path: "/messages", chat: STUDENT_CHAT });

    // Assert
    const group = linkTo("/messages/alumni").parentElement;
    expect(group).toHaveClass("max-md:contents");
    expect(screen.getByRole("complementary")).toHaveClass("max-md:flex-row");
  });
});

describe("AppShell Messages badge", () => {
  test("no badge when nothing is unread", () => {
    // Arrange / Act
    renderShell(studentSections("path"), { path: "/student" });

    // Assert
    expect(linkTo("/messages")).toHaveTextContent(/^Messages$/);
  });

  test.each([
    [3, "3"],
    [150, "99+"],
  ])("a burgundy badge with the unread total (%s reads %s)", (unread, shown) => {
    // Arrange / Act
    renderShell(studentSections("path"), { path: "/student", chat: { ...IDLE_CHAT, unread } });

    // Assert
    const badge = within(linkTo("/messages")).getByText(shown);
    expect(badge).toHaveClass("bg-burgundy");
  });
});

describe("AppShell advisor sidebar", () => {
  const ADVISOR_CHAT = {
    ...IDLE_CHAT,
    conversations: [convo(1, "STUDENT", 1), convo(2, "STUDENT"), convo(3, "STUDENT"), convo(4, "ALUMNI", 1), convo(5, "ALUMNI")],
    unread: 2,
  };

  test("Today, Students and Messages, with no sub-items away from Messages", () => {
    // Arrange / Act
    renderShell(advisorSections("today"), { path: "/advisor", chat: ADVISOR_CHAT });

    // Assert
    expect(linkLabels()).toEqual(["Today", "Students", "Messages2"]);
  });

  test("on Messages, Students and Alumni sit under it with their counts", () => {
    // Arrange / Act
    renderShell(advisorSections("messages"), { path: "/messages/students", chat: ADVISOR_CHAT });

    // Assert
    expect(linkTo("/messages/students")).toHaveTextContent(/^Students\s*3\s*1$/);
    expect(linkTo("/messages/alumni")).toHaveTextContent(/^Alumni\s*2\s*1$/);
    expect(linkTo("/messages/students")).toHaveAttribute("aria-current", "page");
  });
});

describe("AppShell alum sidebar and account chip", () => {
  test("Messages, then Me", () => {
    // Arrange / Act
    renderShell(alumniSections("me"), { path: "/account" });

    // Assert
    expect(linkLabels()).toEqual(["Messages", "Me"]);
    expect(linkTo("/account")).toHaveAttribute("aria-current", "page");
  });

  test("the chip opens the dropdown with the email and Sign out", async () => {
    // Arrange
    renderShell(alumniSections("me"), { path: "/account", session: { role: "ALUMNI" } });

    // Act
    fireEvent.pointerDown(sidebar().getByRole("button", { name: /Ada Test/ }), { button: 0, ctrlKey: false });

    // Assert
    expect(await screen.findByText("a@tulane.edu")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
  });
});

describe("AppShell account panel", () => {
  const STUDENT = { role: "STUDENT", displayName: "Ada Test", initials: "AT" };
  const ADVISOR = { role: "ADVISOR", displayName: "Ada Test", initials: "AT" };

  function Where() {
    const { pathname, search } = useLocation();
    return <output data-testid="url">{`${pathname}${search}`}</output>;
  }

  const renderWith = (sections, path, session, children = <Where />) =>
    render(
      <AuthContext.Provider value={{ session }}>
        <MemoryRouter initialEntries={[path]}>
          <ChatContext.Provider value={IDLE_CHAT}>
            <AppShell sections={sections} user={user} onSignOut={() => {}}>
              {children}
            </AppShell>
          </ChatContext.Provider>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

  test.each([
    ["student", studentSections("path"), "/student", STUDENT],
    ["advisor", advisorSections("today"), "/advisor", ADVISOR],
  ])("the %s chip opens the account panel at ?panel=account, with no dropdown", (_role, sections, path, session) => {
    // Arrange
    renderWith(sections, path, session);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Act
    fireEvent.click(sidebar().getByRole("button", { name: /Ada Test/ }));

    // Assert
    expect(screen.getByRole("dialog")).toHaveTextContent("YOUR ACCOUNT");
    expect(screen.getByTestId("url")).toHaveTextContent(`${path}?panel=account`);
    expect(screen.queryByRole("menuitem", { name: "Sign out" })).not.toBeInTheDocument();
  });

  test.each([
    ["Esc", () => fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })],
    ["the X", () => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }))],
    ["the backdrop", () => fireEvent.click(screen.getByTestId("account-backdrop"))],
  ])("closing with %s puts focus back on the chip", async (_how, closeIt) => {
    // Arrange
    renderWith(studentSections("path"), "/student", STUDENT);
    const chip = sidebar().getByRole("button", { name: /Ada Test/ });
    chip.focus();
    fireEvent.click(chip);
    await waitFor(() => expect(screen.getByRole("dialog")).toContainElement(document.activeElement));

    // Act
    closeIt();

    // Assert
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(chip).toHaveFocus());
  });

  test("?panel= on any shell page opens the panel on that view", () => {
    // Arrange / Act
    renderWith(studentSections("courses"), "/student/courses?panel=account", STUDENT);

    // Assert
    expect(screen.getByRole("dialog")).toHaveTextContent("Academic profile");
  });

  test("an alum never gets the panel, even at ?panel=account", () => {
    // Arrange / Act
    renderWith(alumniSections("messages"), "/messages?panel=account", { role: "ALUMNI" });

    // Assert
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("Show the tour again remounts the page, so its walkthrough starts over", () => {
    // Arrange
    const mounted = vi.fn();
    function Page() {
      useEffect(() => mounted(), []);
      return <Where />;
    }
    renderWith(studentSections("path"), "/student?panel=account", STUDENT, <Page />);
    expect(mounted).toHaveBeenCalledTimes(1);

    // Act
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Show the tour again" }));

    // Assert
    expect(mounted).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("url")).toHaveTextContent(/^\/student$/);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("AppShell huddle and connection notice", () => {
  afterEach(() => {
    vi.mocked(fetchHuddle).mockReset().mockResolvedValue(null);
    act(() => resetConnectionStatus());
  });

  test.each(["ALUMNI", "STUDENT"])("a %s whose huddle poll answers 403 sees no huddle and keeps the page", async (role) => {
    // Arrange
    vi.mocked(fetchHuddle).mockRejectedValue(Object.assign(new Error("Forbidden"), { status: 403 }));
    const sections = role === "ALUMNI" ? alumniSections("messages") : studentSections("path");

    // Act
    renderShell(sections, { path: "/messages", session: { role, token: `${role}-token` } });
    if (role === "STUDENT") await waitFor(() => expect(fetchHuddle).toHaveBeenCalled());

    // Assert
    expect(screen.queryByRole("region", { name: "Huddle" })).not.toBeInTheDocument();
    expect(screen.getByText("Body")).toBeInTheDocument();
  });

  test("the connection notice still shows above the shell when the API is unreachable", () => {
    // Arrange
    render(
      <>
        <ConnectionNotice />
        <MemoryRouter initialEntries={["/messages"]}>
          <AppShell sections={alumniSections("messages")} user={user} onSignOut={() => {}}>
            <p>Body</p>
          </AppShell>
        </MemoryRouter>
      </>,
    );

    // Act
    act(() => setLive(false));

    // Assert
    expect(screen.getByRole("status")).toHaveTextContent("Showing sample data: the server could not be reached.");
    expect(screen.getByText("Body")).toBeInTheDocument();
  });
});

describe("useMessagesNavCounts", () => {
  const hookAt = (path, chat = STUDENT_CHAT) =>
    renderHook(() => useMessagesNavCounts(), {
      wrapper: ({ children }) => (
        <MemoryRouter initialEntries={[path]}>
          <ChatContext.Provider value={chat}>{children}</ChatContext.Provider>
        </MemoryRouter>
      ),
    });

  test("counts conversations and unread by the other person's role", () => {
    // Arrange / Act
    const { result } = hookAt("/messages");

    // Assert
    expect(result.current).toMatchObject({
      filter: null,
      alumniCount: 4,
      alumniUnread: 1,
      advisorsCount: 1,
      advisorsUnread: 0,
      studentsCount: 0,
      unread: 1,
    });
  });

  test.each([
    ["/messages/alumni", "alumni"],
    ["/messages/advisors", "advisors"],
    ["/messages/students", "students"],
    ["/messages/12?in=students", "students"],
    ["/messages/12", null],
    ["/student?in=alumni", null],
  ])("on %s the filter is %s", (path, filter) => {
    // Arrange / Act
    const { result } = hookAt(path);

    // Assert
    expect(result.current.filter).toBe(filter);
  });

  test("leaves the counts off until the conversations have loaded", () => {
    // Arrange / Act
    const { result } = hookAt("/messages", IDLE_CHAT);

    // Assert
    expect(result.current.alumniCount).toBeUndefined();
    expect(result.current.unread).toBe(0);
  });
});

describe("AppShell animated icons", () => {
  test.each([
    ["student", studentSections("path"), 5],
    ["advisor", advisorSections("today"), 3],
    ["alum", alumniSections("messages"), 2],
  ])("the %s sidebar draws an animated icon for every place", (_role, navSections, count) => {
    // Arrange / Act
    renderShell(navSections, { path: "/somewhere" });

    // Assert
    expect(document.querySelectorAll("aside nav svg[data-animated-icon]")).toHaveLength(count);
  });

  test("hovering or focusing an item plays its icon, and leaving stops it", () => {
    // Arrange
    renderShell(studentSections("path"), { path: "/" });
    const link = sidebar().getByRole("link", { name: /^Courses/ });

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
    renderShell(studentSections("courses"), { path: "/student/courses" });
    const atArrival = iconOf(/^Courses/).getAttribute("data-playing");
    act(() => vi.advanceTimersByTime(1500));

    // Assert
    expect(atArrival).toBe("true");
    expect(iconOf(/^Courses/)).toHaveAttribute("data-playing", "false");
    vi.useRealTimers();
  });
});
