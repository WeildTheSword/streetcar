import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { StudentCoursesRoute } from "./StudentCoursesRoute";

vi.mock("@/pages/StudentCoursesPage", () => ({ StudentCoursesPage: () => "Courses page" }));
vi.mock("@/pages/StudentSchedulePage", () => ({ StudentSchedulePage: () => "Schedule page" }));

const renderAt = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Link to="/student/courses?tab=schedule">Open schedule</Link>
      <Routes>
        <Route path="/student/courses" element={<StudentCoursesRoute />} />
      </Routes>
    </MemoryRouter>,
  );

describe("StudentCoursesRoute", () => {
  test.each([
    ["/student/courses", "Courses page"],
    ["/student/courses?tab=catalogue", "Courses page"],
    ["/student/courses?tab=catalogue&term=202710", "Courses page"],
    ["/student/courses?tab=schedule", "Schedule page"],
    ["/student/courses?tab=nonsense", "Courses page"],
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
});
