import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AccountPage } from "./AccountPage";
import { useAuth } from "@/auth/useAuth";
import { fetchAccount } from "@/services/advisorService";
import { fetchSummary } from "@/services/studentService";

vi.mock("@/services/advisorService");
vi.mock("@/services/studentService");
vi.mock("@/auth/useAuth");

const logout = vi.fn();

const signedInAs = (role, displayName) =>
  useAuth.mockReturnValue({
    session: { role, displayName, subtitle: "", initials: "XX" },
    logout,
  });

const SARAH = {
  id: 10,
  name: "Sarah Kim",
  email: "sarah.kim@tulane.edu",
  role: "ALUMNI",
  classYear: null,
  alumni: { school: "Freeman", gradYear: 2016, currentRole: "Analyst, Goldman Sachs IBD", city: "New York, NY" },
  submissionCount: 0,
  appointments: [],
  conversations: [
    { id: 1, withId: 2, withName: "Morgan Thibodaux", status: "reply", statusLabel: "Replied", snippet: "Thursday works.", hasResume: true },
  ],
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <AccountPage />
    </MemoryRouter>,
  );

describe("AccountPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test("an alum's Me page: the hero, the Profile card and the Character card, with no conversations or appointments", async () => {
    // Arrange
    signedInAs("ALUMNI", "Sarah Kim");
    fetchAccount.mockResolvedValue(SARAH);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByRole("heading", { level: 1, name: "ME." })).toBeInTheDocument();
    expect(screen.getByText("SARAH KIM. FREEMAN '16, ANALYST, GOLDMAN SACHS IBD.")).toBeInTheDocument();
    const profile = screen.getByRole("region", { name: "Profile" });
    expect(within(profile).getByRole("heading", { name: "Sarah Kim" })).toBeInTheDocument();
    expect(within(profile).getByText("sarah.kim@tulane.edu")).toBeInTheDocument();
    expect(within(profile).getByText("Alumni")).toBeInTheDocument();
    expect(within(profile).getByText("Freeman '16")).toBeInTheDocument();
    expect(within(profile).getByText("Analyst, Goldman Sachs IBD")).toBeInTheDocument();
    expect(within(profile).getByText("New York, NY")).toBeInTheDocument();
    const character = screen.getByRole("region", { name: "Character" });
    expect(within(character).getByRole("link", { name: "Change character" })).toHaveAttribute("href", "/character");
    expect(screen.queryByText("Conversations")).not.toBeInTheDocument();
    expect(screen.queryByText("Appointments")).not.toBeInTheDocument();
    expect(screen.queryByText("Morgan Thibodaux")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View resume" })).not.toBeInTheDocument();
  });

  test("an alum's sidebar is Messages, then Me, with Me current", async () => {
    // Arrange
    signedInAs("ALUMNI", "Sarah Kim");
    fetchAccount.mockResolvedValue(SARAH);

    // Act
    renderPage();
    await screen.findByRole("heading", { level: 1, name: "ME." });

    // Assert
    const nav = within(screen.getByRole("complementary"));
    expect(nav.getAllByRole("link").map((a) => a.textContent)).toEqual(["Messages", "Me"]);
    expect(nav.getByRole("link", { name: "Me" })).toHaveAttribute("aria-current", "page");
  });

  test.each([
    [{ school: "Freeman", gradYear: null, currentRole: null, city: null }, "SARAH KIM. FREEMAN."],
    [{ school: null, gradYear: 2016, currentRole: "Analyst", city: null }, "SARAH KIM. ANALYST."],
    [null, "SARAH KIM."],
  ])("the hero line leaves out a missing part and its comma (%o)", async (alumni, line) => {
    // Arrange
    signedInAs("ALUMNI", "Sarah Kim");
    fetchAccount.mockResolvedValue({ ...SARAH, alumni });

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText(line)).toBeInTheDocument();
  });

  test("an alum sees the loading line while the account loads", () => {
    // Arrange
    signedInAs("ALUMNI", "Sarah Kim");
    fetchAccount.mockReturnValue(new Promise(() => {}));

    // Act
    renderPage();

    // Assert
    expect(screen.getByText("Loading your account.")).toBeInTheDocument();
  });

  test("an alum whose account fails to load can try again", async () => {
    // Arrange
    signedInAs("ALUMNI", "Sarah Kim");
    fetchAccount.mockRejectedValueOnce(new Error("Network down")).mockResolvedValueOnce(SARAH);
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load your account. Please try again.");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findByRole("heading", { level: 1, name: "ME." })).toBeInTheDocument();
    expect(fetchAccount).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("a student sees their account under the student sidebar", async () => {
    // Arrange
    signedInAs("STUDENT", "Morgan Thibodaux");
    fetchSummary.mockResolvedValue({ alumni: 0, appointments: 1, applications: 4 });
    fetchAccount.mockResolvedValue({
      id: 2,
      name: "Morgan Thibodaux",
      email: "morgan@tulane.edu",
      role: "STUDENT",
      classYear: "2027",
      alumni: null,
      submissionCount: 3,
      appointments: [{ id: 1, withName: "Bill Hudlow", startsAt: "2026-11-17T17:30:00Z", tags: ["Pre-brief ready"] }],
      conversations: [],
    });

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("Bill Hudlow")).toBeInTheDocument();
    const details = screen.getByText("Profiles submitted").closest("dl");
    expect(within(details).getByText("2027")).toBeInTheDocument();
    expect(within(details).getByText("3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /My Path/ })).toHaveAttribute("href", "/student");
    expect(await screen.findByRole("link", { name: /Applications\s*4/ })).toBeInTheDocument();
  });

  test("an advisor's account page sits under Today in the advisor sidebar", async () => {
    // Arrange
    signedInAs("ADVISOR", "Bill Hudlow");
    fetchAccount.mockResolvedValue({
      id: 3,
      name: "Bill Hudlow",
      email: "bill.hudlow@tulane.edu",
      role: "ADVISOR",
      classYear: null,
      alumni: null,
      submissionCount: 0,
      appointments: [],
      conversations: [],
    });

    // Act
    renderPage();
    await screen.findByRole("heading", { name: "Bill Hudlow" });

    // Assert
    expect(screen.getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");
    expect(fetchSummary).not.toHaveBeenCalled();
    const details = screen.getByText("Role").closest("dl");
    expect(within(details).getByText("Advisor")).toBeInTheDocument();
  });

  test("signing out from the account menu calls logout", async () => {
    // Arrange
    signedInAs("ALUMNI", "Sarah Kim");
    fetchAccount.mockResolvedValue({
      id: 10, name: "Sarah Kim", email: "s@x", role: "ALUMNI", classYear: null, alumni: null,
      submissionCount: 0, appointments: [], conversations: [],
    });
    renderPage();
    await screen.findByRole("heading", { level: 1, name: "ME." });

    // Act
    fireEvent.pointerDown(screen.getByRole("button", { name: /Sarah Kim/ }), { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));

    // Assert
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
