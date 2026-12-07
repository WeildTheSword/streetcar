import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { StudentSchedulePage } from "./StudentSchedulePage";
import {
  fetchCompletedCourses,
  fetchSchedule,
  fetchSummary,
  removeFromSchedule,
} from "@/services/studentService";

vi.mock("@/services/studentService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { displayName: "Morgan Thibodaux", subtitle: "Finance + CS · Junior", initials: "MT" },
    logout: vi.fn(),
    restartDemo: vi.fn(),
  }),
}));

const SAVED = [
  {
    code: "FINE 4170",
    title: "Financial Modeling",
    credits: 3,
    instructor: "Vinh C Tran",
    meeting: "MW 3:30-4:45 pm",
    section: "02",
    crn: "66626",
    rating: { score: 5, count: 22, difficulty: 2.6, url: "https://www.ratemyprofessors.com/professor/2836125" },
  },
  {
    code: "ACCN 4130",
    title: "Financial Statement Analysis",
    credits: 3,
    instructor: "Deen Kemsley",
    meeting: "MW 4:00-5:15 pm",
    section: "01",
    crn: "65423",
    rating: null,
  },
];

const renderPage = () =>
  render(
    <MemoryRouter>
      <StudentSchedulePage />
    </MemoryRouter>,
  );

describe("StudentSchedulePage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchSummary.mockResolvedValue({ alumni: 3, appointments: 1, applications: 6 });
    fetchSchedule.mockResolvedValue(SAVED);
    fetchCompletedCourses.mockResolvedValue([]);
  });

  test("lays out the saved courses by day, with credits, conflicts and ratings", async () => {
    // Arrange
    fetchCompletedCourses.mockResolvedValue([
      { code: "ACCN 2010", title: "Financial Accounting", term: "Fall 2025", credits: 3, grade: "A+", status: "COMPLETED" },
    ]);

    // Act
    renderPage();

    // Assert
    expect(await screen.findAllByTestId("schedule-item")).toHaveLength(2);
    expect(screen.getByText("Fall 2026 · 6 credits")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("FINE 4170 overlaps ACCN 4130");
    const monday = screen.getByRole("region", { name: "Monday" });
    expect(within(monday).getByText("FINE 4170")).toBeInTheDocument();
    expect(within(monday).getByText("3:30 pm to 4:45 pm")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Tuesday" })).getByText("Free")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Rate My Professors: 5.0 out of 5/ })).toBeInTheDocument();
    expect(await screen.findByText("Fall 2025 · 3 credits")).toBeInTheDocument();
    expect(screen.getByText("ACCN 2010 · Financial Accounting")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Schedule/ })).toHaveAttribute("aria-current", "page");
  });

  test("a heart takes a course off the schedule through the API", async () => {
    // Arrange
    removeFromSchedule.mockResolvedValue(null);
    renderPage();
    const heart = await screen.findByRole("button", { name: "Remove FINE 4170 from your schedule" });

    // Act
    fireEvent.click(heart);

    // Assert
    await waitFor(() => expect(removeFromSchedule).toHaveBeenCalledWith("66626"));
    expect(screen.getAllByTestId("schedule-item")).toHaveLength(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("with nothing saved and no past courses it says how to add them", async () => {
    // Arrange
    fetchSchedule.mockResolvedValue([]);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText(/Nothing saved yet/)).toBeInTheDocument();
    expect(await screen.findByText(/No past courses on file/)).toBeInTheDocument();
  });

  test("a schedule that could not load can be retried", async () => {
    // Arrange
    fetchSchedule.mockRejectedValueOnce(new Error("Unable to load your schedule. Please try again.")).mockResolvedValue(SAVED);
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load your schedule. Please try again.");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findAllByTestId("schedule-item")).toHaveLength(2);
  });
});
