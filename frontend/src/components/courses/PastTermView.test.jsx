import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { PastTermView } from "./PastTermView";
import { AccountPanelProvider } from "@/components/account/AccountPanelContext";

vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));

const SPRING = { code: "202510", name: "Spring 2025", kind: "past" };
// The record's Spring 2025 courses (GET /me/completed-courses): inCatalogue is the server's catalogue match.
const COURSES = [
  { code: "FINE 3010", title: "Financial Management", term: "Spring 2025", grade: "A", credits: 3, status: "COMPLETED", inCatalogue: true },
  { code: "MATH 1220", title: "Calculus II", term: "Spring 2025", grade: "B+", credits: 4, status: "COMPLETED", inCatalogue: false },
  { code: "ECON 1010", title: "Principles of Economics", term: "Spring 2025", grade: null, credits: 3, status: "TRANSFER", inCatalogue: true },
  { code: "CMPS 1600", title: "Intro to Computer Science II", term: "Spring 2025", grade: null, credits: 4, status: "IN_PROGRESS", inCatalogue: true },
];
const PROFILE = { id: 2, completedCourses: "FINE 3010, math-1220, ECON 1010", createdAt: "2026-11-12T15:00:00Z" };

function WhereAmI() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

const renderView = (props = {}) =>
  render(
    <MemoryRouter initialEntries={["/student/courses?term=202510&tab=schedule"]}>
      <AccountPanelProvider>
        <PastTermView term={SPRING} courses={COURSES} profile={PROFILE} profileLoaded {...props} />
        <WhereAmI />
      </AccountPanelProvider>
    </MemoryRouter>,
  );

const row = (code) => screen.getAllByTestId("past-course").find((item) => within(item).queryByText(new RegExp(code)));

describe("PastTermView", () => {
  test("lists the term's courses from the record with grades, credits, tags, totals and no grid", () => {
    // Arrange + Act
    renderView();

    // Assert
    const card = screen.getByRole("region", { name: "Taken · Spring 2025" });
    expect(within(card).getByText("4 courses")).toBeInTheDocument();
    expect(within(row("FINE 3010")).getByText("FINE 3010 · Financial Management")).toBeInTheDocument();
    expect(within(row("FINE 3010")).getByText("3 cr")).toBeInTheDocument();
    expect(within(row("FINE 3010")).getByText("A")).toBeInTheDocument();
    expect(within(row("MATH 1220")).getByText("B+")).toBeInTheDocument();
    expect(within(row("MATH 1220")).getByText("Not in the catalogue")).toBeInTheDocument();
    expect(within(row("FINE 3010")).queryByText("Not in the catalogue")).not.toBeInTheDocument();
    expect(within(row("ECON 1010")).getByText("Transfer")).toBeInTheDocument();
    expect(within(row("CMPS 1600")).getByText("In progress")).toBeInTheDocument();
    expect(within(card).queryByText("Study abroad")).not.toBeInTheDocument();
    expect(within(card).getByTestId("term-credits")).toHaveTextContent("10credits");
    expect(within(card).getByTestId("term-gpa")).toHaveTextContent("3.62term GPA");
    expect(screen.getByText("Class times are not on file for past terms.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Monday" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Save|Remove/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Update past courses" })).toHaveAttribute(
      "href",
      `/onboarding?step=transcript&return=${encodeURIComponent("/student/courses?term=202510&tab=schedule")}`,
    );
  });

  test("checked against the academic profile: the term matches when every taken course is on it", () => {
    // Arrange + Act
    renderView();

    // Assert
    const check = screen.getByRole("region", { name: "Checked against your academic profile" });
    expect(within(check).getByText(/Spring 2025 matches\.$/)).toBeInTheDocument();
  });

  test("checked against the academic profile: a taken course the profile lacks is named", () => {
    // Arrange + Act
    renderView({ profile: { ...PROFILE, completedCourses: "FINE 3010" } });

    // Assert
    const check = screen.getByRole("region", { name: "Checked against your academic profile" });
    expect(within(check).getByText(/Not on it yet: MATH 1220, ECON 1010\.$/)).toBeInTheDocument();
  });

  test("with no profile submitted it says so", () => {
    // Arrange + Act
    renderView({ profile: undefined });

    // Assert
    expect(screen.getByText("No academic profile submitted yet. Submit one to check this term against it.")).toBeInTheDocument();
  });

  test("Open academic profile opens the account panel on academic", () => {
    // Arrange
    renderView();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Open academic profile" }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent("/student/courses?term=202510&tab=schedule&panel=academic");
  });

  test("a term with nothing in the record says so, with no totals", () => {
    // Arrange + Act
    renderView({ term: { code: "202310", name: "Spring 2023", kind: "past" }, courses: [] });

    // Assert
    expect(screen.getByText("No courses on file for Spring 2023.")).toBeInTheDocument();
    expect(screen.queryByTestId("term-gpa")).not.toBeInTheDocument();
  });
});
