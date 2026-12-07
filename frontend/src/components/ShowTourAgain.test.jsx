import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ShowTourAgain } from "./ShowTourAgain";
import { useAuth } from "@/auth/useAuth";
import { hasSeenTour, markTourSeen } from "@/lib/dawnTour";

vi.mock("@/auth/useAuth");

const BILL = { role: "ADVISOR", displayName: "Bill Hudlow" };

const renderAt = () =>
  render(
    <MemoryRouter initialEntries={["/account"]}>
      <Routes>
        <Route path="/account" element={<ShowTourAgain />} />
        <Route path="/advisor" element={<p>Advisor console</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("ShowTourAgain", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ session: BILL });
  });
  afterEach(() => {
    localStorage.clear();
  });

  test("renders a button for a student or an advisor, and nothing for an alum", () => {
    // Arrange
    renderAt();
    const forAdvisor = screen.getByRole("button", { name: "Show the tour again" });
    useAuth.mockReturnValue({ session: { role: "ALUMNI", displayName: "Sarah Kim" } });

    // Act
    renderAt();

    // Assert
    expect(forAdvisor).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Show the tour again" })).toHaveLength(1);
  });

  test("forgets the walkthroughs this account has seen and opens its dashboard", () => {
    // Arrange
    markTourSeen(BILL, "intro");
    markTourSeen(BILL, "prebrief");
    renderAt();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Show the tour again" }));

    // Assert
    expect(screen.getByText("Advisor console")).toBeInTheDocument();
    expect(hasSeenTour(BILL, "intro")).toBe(false);
    expect(hasSeenTour(BILL, "prebrief")).toBe(false);
  });
});
