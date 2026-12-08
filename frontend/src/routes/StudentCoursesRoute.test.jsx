import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { StudentCoursesRoute } from "./StudentCoursesRoute";

vi.mock("@/pages/StudentCoursesPage", () => ({ StudentCoursesPage: () => "Courses page" }));
vi.mock("@/pages/StudentSchedulePage", () => ({ StudentSchedulePage: () => "Schedule page" }));

function WhereAmI() {
  const location = useLocation();
  return (
    <p data-testid="where" data-from-catalogue={String(Boolean(location.state?.fromCatalogue))}>
      {`${location.pathname}${location.search}`}
    </p>
  );
}

const renderAt = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Link to="/student/courses?tab=schedule">Open schedule</Link>
      <Routes>
        <Route path="/student/courses" element={<StudentCoursesRoute />} />
      </Routes>
      <WhereAmI />
    </MemoryRouter>,
  );

describe("StudentCoursesRoute", () => {
  test.each([
    ["/student/courses", "Courses page"],
    ["/student/courses?tab=catalogue", "Courses page"],
    ["/student/courses?tab=catalogue&term=202710", "Courses page"],
    ["/student/courses?tab=schedule", "Schedule page"],
    ["/student/courses?tab=nonsense", "Courses page"],
    ["/student/courses?tab=catalogue&term=202630", "Courses page"],
    ["/student/courses?term=202510&tab=schedule", "Schedule page"],
  ])("at %s renders the %s", (url, page) => {
    // Arrange + Act
    renderAt(url);

    // Assert
    expect(screen.getByText(page)).toBeInTheDocument();
  });

  test("switching the tab to schedule swaps the catalogue for the schedule", () => {
    // Arrange
    renderAt("/student/courses");
    expect(screen.getByText("Courses page")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("link", { name: "Open schedule" }));

    // Assert
    expect(screen.getByText("Schedule page")).toBeInTheDocument();
    expect(screen.queryByText("Courses page")).not.toBeInTheDocument();
  });

  test.each([
    ["/student/courses?term=202510&tab=catalogue", "/student/courses?term=202510&tab=schedule"],
    ["/student/courses?term=202510", "/student/courses?term=202510&tab=schedule"],
  ])("a past term on Catalogue (%s) switches to My schedule for that term", (url, landed) => {
    // Arrange + Act
    renderAt(url);

    // Assert
    expect(screen.getByText("Schedule page")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent(landed);
    expect(screen.getByTestId("where")).toHaveAttribute("data-from-catalogue", "true");
  });
});
