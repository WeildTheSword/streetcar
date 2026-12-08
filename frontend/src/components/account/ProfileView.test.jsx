import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ProfileView } from "./ProfileView";
import { AuthContext } from "@/auth/authContext";
import { fetchAccount } from "@/services/advisorService";
import { fetchGoal } from "@/services/studentService";

vi.mock("@/services/advisorService");
vi.mock("@/services/studentService");
vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));

const STUDENT = {
  id: 1,
  name: "Ada Test",
  email: "ada@tulane.edu",
  role: "STUDENT",
  classYear: 2027,
  submissionCount: 2,
  appointments: [],
  conversations: [],
};

const ADVISOR = { ...STUDENT, name: "Bill Hudlow", email: "bill@tulane.edu", role: "ADVISOR", classYear: null };

const renderView = (role, onBack = () => {}) =>
  render(
    <AuthContext.Provider value={{ session: { role, displayName: "Ada Test", initials: "AT" } }}>
      <ProfileView onBack={onBack} />
    </AuthContext.Provider>,
  );

const fact = (label) => screen.getByText(label).nextElementSibling;

describe("ProfileView", () => {
  beforeEach(() => vi.resetAllMocks());

  test("a student sees name, initials, role, email, class year and profiles submitted", async () => {
    // Arrange
    fetchAccount.mockResolvedValue(STUDENT);

    // Act
    renderView("STUDENT");

    // Assert
    expect(await screen.findByText("Name")).toBeInTheDocument();
    expect(screen.getByText("Profile.")).toBeInTheDocument();
    expect(fact("Name")).toHaveTextContent("Ada Test");
    expect(fact("Initials")).toHaveTextContent("AT");
    expect(fact("Role")).toHaveTextContent("Student");
    expect(fact("Email")).toHaveTextContent("ada@tulane.edu");
    expect(fact("Class year")).toHaveTextContent("2027");
    expect(fact("Profiles submitted")).toHaveTextContent("2");
  });

  test("a student sees their career goal, read only, from GET /me/goal", async () => {
    // Arrange
    fetchAccount.mockResolvedValue(STUDENT);
    fetchGoal.mockResolvedValue({ targetRole: "Investment Banker", targetCompany: "Goldman Sachs" });

    // Act
    renderView("STUDENT");

    // Assert
    expect(await screen.findByText("Investment Banker at Goldman Sachs")).toBeInTheDocument();
    expect(fact("Goal")).toHaveTextContent("Investment Banker at Goldman Sachs");
    expect(screen.queryByRole("button", { name: /edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  test.each([
    [{ targetRole: "Consultant", targetCompany: null }, "Consultant"],
    [null, "Not set"],
  ])("a goal of %j reads %s", async (goal, shown) => {
    // Arrange
    fetchAccount.mockResolvedValue(STUDENT);
    fetchGoal.mockResolvedValue(goal);

    // Act
    renderView("STUDENT");
    await screen.findByText("ada@tulane.edu");

    // Assert
    await waitFor(() => expect(fact("Goal")).toHaveTextContent(shown));
  });

  test("an advisor sees no class year and no profiles submitted", async () => {
    // Arrange
    fetchAccount.mockResolvedValue(ADVISOR);

    // Act
    renderView("ADVISOR");

    // Assert
    expect(await screen.findByText("bill@tulane.edu")).toBeInTheDocument();
    expect(fact("Role")).toHaveTextContent("Advisor");
    expect(screen.queryByText("Class year")).not.toBeInTheDocument();
    expect(screen.queryByText("Profiles submitted")).not.toBeInTheDocument();
    expect(screen.queryByText("Goal")).not.toBeInTheDocument();
    expect(fetchGoal).not.toHaveBeenCalled();
  });

  test("a failed load says so", async () => {
    // Arrange
    fetchAccount.mockRejectedValue(new Error("Unable to load your account. Please try again."));

    // Act
    renderView("STUDENT");

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load your account. Please try again.");
  });

  test("the back arrow returns to the panel home", async () => {
    // Arrange
    fetchAccount.mockResolvedValue(STUDENT);
    const onBack = vi.fn();
    renderView("STUDENT", onBack);
    await screen.findByText("ada@tulane.edu");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Your account" }));

    // Assert
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
