import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ResumeViewPage } from "./ResumeViewPage";
import { fetchStudentResume } from "@/services/studentService";

vi.mock("@/services/studentService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { role: "ADVISOR", displayName: "Bill Hudlow", subtitle: "Freeman", initials: "BH" },
    logout: vi.fn(),
  }),
}));

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/resumes/4"]}>
      <Routes>
        <Route path="/resumes/:studentId" element={<ResumeViewPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe("ResumeViewPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test("shows the student's resume read-only", async () => {
    // Arrange
    fetchStudentResume.mockResolvedValue({
      header: { name: "Chris Boudreaux", contactLine: "chris@tulane.edu" },
      sections: [{ title: "Experience", entries: [] }],
    });

    // Act
    renderPage();

    // Assert
    expect(await screen.findByRole("heading", { level: 1, name: "Chris Boudreaux" })).toBeInTheDocument();
    expect(fetchStudentResume).toHaveBeenCalledWith("4");
    expect(screen.queryByRole("button", { name: /Replace/ })).not.toBeInTheDocument();
  });

  test("says so when the student has no resume on file", async () => {
    // Arrange
    fetchStudentResume.mockResolvedValue(null);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("No resume on file for this student.")).toBeInTheDocument();
  });

  test("shows the server's reason when the resume cannot be opened", async () => {
    // Arrange
    fetchStudentResume.mockRejectedValue(new Error("You do not have permission to do that."));

    // Act
    renderPage();

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("You do not have permission to do that.");
  });
});
