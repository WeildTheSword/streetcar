import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { StudentSchedulePage } from "./StudentSchedulePage";
import { fetchCatalog } from "@/services/courseService";
import {
  addToSchedule,
  fetchCompletedCourses,
  fetchSchedule,
  fetchSummary,
  removeFromSchedule,
} from "@/services/studentService";

vi.mock("@/services/studentService");
vi.mock("@/services/courseService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { displayName: "Morgan Thibodaux", subtitle: "Finance + CS · Junior", initials: "MT" },
    logout: vi.fn(),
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

const EBIO = {
  code: "EBIO 1010",
  title: "Principles of Biology",
  credits: 4,
  instructor: null,
  meeting: null,
  section: null,
  crn: null,
  rating: null,
};
const EBIO_SECTIONS = [
  { crn: "35865", section: "01", instructor: "Donata Henry", meeting: "MWF 10:00-10:50 am", rating: null },
  { crn: "35866", section: "02", instructor: "Sam Carter", meeting: "TR 1:00-2:15 pm", rating: null },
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

  test("past courses leave out what is in progress this term and keep every other course", async () => {
    // Arrange
    fetchCompletedCourses.mockResolvedValue([
      { code: "CMPS 3300", title: "Software Studio", term: "2026 Fall", credits: 3, grade: null, status: "IN_PROGRESS" },
      { code: "ACCN 2010", title: "Financial Accounting", term: "2026 Fall", credits: 3, grade: "A", status: "COMPLETED" },
      { code: "ECON 1010", title: "Principles of Economics", term: "Spring 2026", credits: 3, grade: null, status: "IN_PROGRESS" },
    ]);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("ACCN 2010 · Financial Accounting")).toBeInTheDocument();
    expect(screen.getByText("ECON 1010 · Principles of Economics")).toBeInTheDocument();
    expect(screen.queryByText("CMPS 3300 · Software Studio")).not.toBeInTheDocument();
    expect(screen.getByText("3 credits earned")).toBeInTheDocument();
  });

  test("a course with several sections and no meeting offers to choose its section, and the choice replaces it", async () => {
    // Arrange
    fetchSchedule.mockResolvedValue([EBIO]);
    fetchCatalog.mockResolvedValue([
      { code: "EBIO 1015", title: "Other", credits: 1, sections: EBIO_SECTIONS },
      { code: "EBIO 1010", title: "Principles of Biology", credits: 4, sections: EBIO_SECTIONS },
    ]);
    addToSchedule.mockResolvedValue(null);
    removeFromSchedule.mockResolvedValue(null);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Choose your section" }));

    // Act
    fireEvent.click(await screen.findByRole("button", { name: /TR 1:00-2:15 pm · Sam Carter/ }));

    // Assert
    await waitFor(() => expect(removeFromSchedule).toHaveBeenCalledWith("EBIO 1010"));
    expect(addToSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ code: "EBIO 1010", crn: "35866", section: "02", meeting: "TR 1:00-2:15 pm", credits: 4 }),
    );
    expect(await screen.findByText("Sam Carter · TR 1:00-2:15 pm")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Choose your section" })).not.toBeInTheDocument();
    expect(screen.getAllByTestId("schedule-item")).toHaveLength(1);
  });

  test("a course with no meeting and one or no catalogue section shows no choice", async () => {
    // Arrange
    fetchSchedule.mockResolvedValue([EBIO]);
    fetchCatalog.mockResolvedValue([{ code: "EBIO 1010", title: "Principles of Biology", sections: [EBIO_SECTIONS[0]] }]);

    // Act
    renderPage();

    // Assert
    await screen.findAllByTestId("schedule-item");
    await waitFor(() => expect(fetchCatalog).toHaveBeenCalledWith("EBIO 1010", 10));
    expect(screen.queryByRole("button", { name: "Choose your section" })).not.toBeInTheDocument();
  });

  test("two saved entries with the same code and no crn render without a duplicate key warning", async () => {
    // Arrange
    const twin = { code: "1LAW 1110", title: "Law and Society", credits: 3, instructor: null, meeting: "MW 9:00-9:50 am", section: null, crn: null, rating: null };
    fetchSchedule.mockResolvedValue([twin, { ...twin }]);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});

    // Act
    renderPage();

    // Assert
    expect(await screen.findAllByTestId("schedule-item")).toHaveLength(2);
    expect(errors.mock.calls.flat().join(" ")).not.toMatch(/same key/);
    errors.mockRestore();
  });
});
