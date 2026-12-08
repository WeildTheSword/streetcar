import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { RecordView } from "./RecordView";
import { AuthContext } from "@/auth/authContext";
import { fetchStudent } from "@/services/api";
import { FALLBACK_STUDENT } from "@/data/fallback";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/services/api");
vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));

const renderView = (onBack = () => {}) =>
  render(
    <AuthContext.Provider
      value={{ session: { role: "STUDENT", profileId: "morgan-thibodaux", displayName: "Ada Test", initials: "AT" } }}
    >
      <MemoryRouter>
        <RecordView onBack={onBack} />
      </MemoryRouter>
    </AuthContext.Provider>,
  );

describe("RecordView", () => {
  beforeEach(() => vi.resetAllMocks());

  test("shows the fingerprint summary: Major, Year, GPA, Match, target role and basis", async () => {
    // Arrange
    fetchStudent.mockResolvedValue(FALLBACK_STUDENT);

    // Act
    renderView();

    // Assert
    expect(await screen.findByText(FALLBACK_STUDENT.matchBasis)).toBeInTheDocument();
    expect(fetchStudent).toHaveBeenCalledWith("morgan-thibodaux");
    expect(screen.getByText("Your record.")).toBeInTheDocument();
    expect(screen.getByText("Major")).toBeInTheDocument();
    expect(screen.getByText(FALLBACK_STUDENT.major)).toBeInTheDocument();
    expect(screen.getByText("Year")).toBeInTheDocument();
    expect(screen.getByText(Number(FALLBACK_STUDENT.gpa).toFixed(2))).toBeInTheDocument();
    expect(screen.getByText(`${FALLBACK_STUDENT.matchPercent}%`)).toBeInTheDocument();
    expect(screen.getAllByText(FALLBACK_STUDENT.targetRole).length).toBeGreaterThan(0);
  });

  test("leaves the transcript table out", async () => {
    // Arrange
    fetchStudent.mockResolvedValue(FALLBACK_STUDENT);

    // Act
    renderView();
    await screen.findByText(FALLBACK_STUDENT.matchBasis);

    // Assert
    expect(screen.queryByText("Transcript")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  test("keeps the fingerprint page's retake: a link to /onboarding", async () => {
    // Arrange
    fetchStudent.mockResolvedValue(FALLBACK_STUDENT);

    // Act
    renderView();
    await screen.findByText(FALLBACK_STUDENT.matchBasis);

    // Assert
    expect(screen.getByRole("link", { name: "Retake fingerprint" })).toHaveAttribute("href", "/onboarding");
  });

  test("the back arrow calls onBack", async () => {
    // Arrange
    fetchStudent.mockResolvedValue(FALLBACK_STUDENT);
    const onBack = vi.fn();
    renderView(onBack);
    await screen.findByText(FALLBACK_STUDENT.matchBasis);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Your account" }));

    // Assert
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
