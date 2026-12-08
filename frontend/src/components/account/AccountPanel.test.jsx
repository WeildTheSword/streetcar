import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigationType } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AccountPanel } from "./AccountPanel";
import { AccountPanelProvider } from "./AccountPanelContext";
import { AuthContext } from "@/auth/authContext";
import { fetchAccount } from "@/services/advisorService";
import { fetchStudent } from "@/services/api";
import { fetchSubmissions } from "@/services/submissionService";
import { FALLBACK_STUDENT } from "@/data/fallback";

vi.mock("@/services/advisorService");
vi.mock("@/services/api");
vi.mock("@/services/submissionService");
vi.mock("@/services/studentService");
vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));

const motionPreference = vi.hoisted(() => ({ reduce: false }));
vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal()),
  useReducedMotion: () => motionPreference.reduce,
}));

const STUDENT_USER = { name: "Ada Test", subtitle: "Finance + CS · Junior", initials: "AT", email: "ada@tulane.edu" };
const ADVISOR_USER = { name: "Bill Hudlow", subtitle: "Freeman · Consultant", initials: "BH", email: "bill@tulane.edu" };

function Where() {
  const { pathname, search } = useLocation();
  return (
    <>
      <output data-testid="url">{`${pathname}${search}`}</output>
      <output data-testid="nav">{useNavigationType()}</output>
    </>
  );
}

const renderPanel = (path, { role = "STUDENT", onSignOut = () => {}, onTourReset = () => {} } = {}) => {
  const user = role === "ADVISOR" ? ADVISOR_USER : STUDENT_USER;
  return render(
    <AuthContext.Provider value={{ session: { role, displayName: user.name, initials: user.initials, profileId: "p1" } }}>
      <MemoryRouter initialEntries={[path]}>
        <AccountPanelProvider>
          <button type="button">Outside</button>
          <Where />
          <AccountPanel role={role} user={user} onSignOut={onSignOut} onTourReset={onTourReset} />
        </AccountPanelProvider>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
};

const panel = () => screen.getByRole("dialog");
const url = () => screen.getByTestId("url").textContent;

describe("AccountPanel, student home (frame 44)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchAccount.mockResolvedValue({ name: "Ada Test", email: "ada@tulane.edu", role: "STUDENT" });
    fetchStudent.mockResolvedValue(FALLBACK_STUDENT);
    fetchSubmissions.mockResolvedValue([]);
  });

  test("top to bottom: tile, YOUR ACCOUNT, name, line, two buttons, three rows, Sign out", () => {
    // Arrange / Act
    renderPanel("/student?panel=account");

    // Assert
    const dialog = within(panel());
    const text = panel().textContent;
    expect(dialog.getByTestId("account-tile")).toBeInTheDocument();
    expect(dialog.getByText("YOUR ACCOUNT")).toBeInTheDocument();
    expect(dialog.getByRole("heading", { name: "Ada Test." })).toHaveClass("uppercase");
    expect(dialog.getByText("Finance + CS, Junior · ada@tulane.edu")).toBeInTheDocument();
    expect(dialog.getByRole("link", { name: "Change character" })).toHaveAttribute("href", "/character");
    expect(dialog.getByRole("button", { name: "Show the tour again" })).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: /^Profile/ })).toHaveTextContent("Name, email, class year, goal");
    expect(dialog.getByRole("button", { name: /^Your record/ })).toHaveTextContent(
      "Your ticket, major, GPA, match, onboarding answers",
    );
    expect(dialog.getByRole("button", { name: /^Your record/ }).querySelector("svg")).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: /^Academic profile/ })).toHaveTextContent(
      "Your submitted profiles: add, edit",
    );
    expect(dialog.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    const order = ["YOUR ACCOUNT", "Ada Test.", "Change character", "Show the tour again", "Profile", "Your record", "Academic profile", "Sign out"];
    const positions = order.map((s) => text.indexOf(s));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  test("Sign out signs out", () => {
    // Arrange
    const onSignOut = vi.fn();
    renderPanel("/student?panel=account", { onSignOut });

    // Act
    fireEvent.click(within(panel()).getByRole("button", { name: "Sign out" }));

    // Assert
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  test("Show the tour again is the existing action: it goes home and resets the page", () => {
    // Arrange
    const onTourReset = vi.fn();
    renderPanel("/student/courses?panel=account", { onTourReset });

    // Act
    fireEvent.click(within(panel()).getByRole("button", { name: "Show the tour again" }));

    // Assert
    expect(onTourReset).toHaveBeenCalledTimes(1);
    expect(url()).toBe("/student");
  });

  test.each([
    [/^Profile/, "profile"],
    [/^Your record/, "record"],
    [/^Academic profile/, "academic"],
  ])("the %s row opens ?panel=%s", (name, view) => {
    // Arrange
    renderPanel("/student?panel=account");

    // Act
    fireEvent.click(within(panel()).getByRole("button", { name }));

    // Assert
    expect(url()).toBe(`/student?panel=${view}`);
  });
});

describe("AccountPanel, advisor home (frame 26)", () => {
  beforeEach(() => vi.resetAllMocks());

  test("Profile and Your sessions, the two buttons and Sign out; no Your record, no Academic profile", () => {
    // Arrange / Act
    renderPanel("/advisor?panel=account", { role: "ADVISOR" });

    // Assert
    const dialog = within(panel());
    expect(dialog.getByRole("heading", { name: "Bill Hudlow." })).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: /^Profile/ })).toBeInTheDocument();
    const sessions = dialog.getByRole("link", { name: /^Your sessions/ });
    expect(sessions).toHaveAttribute("href", "/advisor?view=sessions");
    expect(sessions).toHaveTextContent("Every session you have booked");
    expect(dialog.getByRole("link", { name: "Change character" })).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Show the tour again" })).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(dialog.queryByText("Your record")).not.toBeInTheDocument();
    expect(dialog.queryByText("Academic profile")).not.toBeInTheDocument();
  });

  test("Your sessions goes to /advisor?view=sessions", () => {
    // Arrange
    renderPanel("/advisor?panel=account", { role: "ADVISOR" });

    // Act
    fireEvent.click(within(panel()).getByRole("link", { name: /^Your sessions/ }));

    // Assert
    expect(url()).toBe("/advisor?view=sessions");
  });

  test.each(["record", "academic"])("an advisor at ?panel=%s gets the panel home", (view) => {
    // Arrange / Act
    renderPanel(`/advisor?panel=${view}`, { role: "ADVISOR" });

    // Assert
    expect(within(panel()).getByText("YOUR ACCOUNT")).toBeInTheDocument();
    expect(fetchStudent).not.toHaveBeenCalled();
    expect(fetchSubmissions).not.toHaveBeenCalled();
  });
});

describe("AccountPanel views", () => {
  beforeEach(() => vi.resetAllMocks());

  test("?panel=profile shows the Profile view, and its back arrow returns home", async () => {
    // Arrange
    fetchAccount.mockResolvedValue({ name: "Ada Test", email: "ada@tulane.edu", role: "STUDENT", classYear: 2027, submissionCount: 1 });
    renderPanel("/student?panel=profile");
    expect(await within(panel()).findByText("Profiles submitted")).toBeInTheDocument();

    // Act
    fireEvent.click(within(panel()).getByRole("button", { name: "Your account" }));

    // Assert
    expect(url()).toBe("/student?panel=account");
    expect(within(panel()).getByText("YOUR ACCOUNT")).toBeInTheDocument();
  });

  test("?panel=record shows the record summary", async () => {
    // Arrange
    fetchStudent.mockResolvedValue(FALLBACK_STUDENT);

    // Act
    renderPanel("/student?panel=record");

    // Assert
    expect(await within(panel()).findByTestId("ticket-front")).toBeInTheDocument();
    expect(within(panel()).getByText("Your record.")).toBeInTheDocument();
    expect(within(panel()).queryByText(FALLBACK_STUDENT.matchBasis)).not.toBeInTheDocument();
  });

  test("?panel=academic shows the submissions list inside the panel", async () => {
    // Arrange
    fetchSubmissions.mockResolvedValue([]);

    // Act
    renderPanel("/student?panel=academic");

    // Assert
    expect(await within(panel()).findByText("No profiles submitted yet.")).toBeInTheDocument();
    expect(within(panel()).getByRole("heading", { name: "Academic Profile" })).toBeInTheDocument();
    expect(within(panel()).getByRole("button", { name: "Save profile" })).toBeInTheDocument();
  });
});

describe("AccountPanel open and close", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => {
    motionPreference.reduce = false;
  });

  test("closed without ?panel", () => {
    // Arrange / Act
    renderPanel("/student");

    // Assert
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("the X closes it, removing panel with replace", () => {
    // Arrange
    renderPanel("/student?term=1&panel=account");

    // Act
    fireEvent.click(within(panel()).getByRole("button", { name: "Close" }));

    // Assert
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(url()).toBe("/student?term=1");
    expect(screen.getByTestId("nav").textContent).toBe("REPLACE");
  });

  test("Esc closes it", () => {
    // Arrange
    renderPanel("/student?panel=account");

    // Act
    fireEvent.keyDown(panel(), { key: "Escape" });

    // Assert
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(url()).toBe("/student");
  });

  test("a click on the dimmed backdrop closes it", async () => {
    // Arrange
    renderPanel("/student?panel=account");
    const backdrop = screen.getByTestId("account-backdrop");
    expect(backdrop).toHaveClass("bg-ink/40");

    // Act
    fireEvent.click(backdrop);

    // Assert
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(url()).toBe("/student");
  });

  test("focus moves inside and stays trapped there", async () => {
    // Arrange
    renderPanel("/student?panel=account");
    await waitFor(() => expect(panel()).toContainElement(document.activeElement));

    // Act
    act(() => screen.getByRole("button", { name: "Outside", hidden: true }).focus());

    // Assert
    expect(panel()).toContainElement(document.activeElement);
    // The page behind is hidden from assistive tech while the panel is open.
    expect(screen.getByRole("button", { name: "Outside", hidden: true }).closest('[aria-hidden="true"]')).not.toBeNull();
  });

  test("slides in from the left, full width under 768 px and 470 px from md up", () => {
    // Arrange / Act
    renderPanel("/student?panel=account");

    // Assert
    expect(panel()).toHaveAttribute("data-motion", "slide");
    expect(panel().style.transform).toContain("translateX(-100%)");
    expect(panel()).toHaveClass("left-0", "w-full", "md:w-[470px]");
  });

  test("with reduced motion there is no slide", () => {
    // Arrange
    motionPreference.reduce = true;

    // Act
    renderPanel("/student?panel=account");

    // Assert
    expect(panel()).toHaveAttribute("data-motion", "static");
    expect(panel().style.transform).not.toContain("-100%");
  });
});
