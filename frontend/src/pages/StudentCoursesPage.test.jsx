import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { StudentCoursesPage } from "./StudentCoursesPage";
import { fetchCatalog, fetchCourses } from "@/services/courseService";
import { fetchSubmissions } from "@/services/submissionService";
import {
  addToSchedule,
  fetchCompletedCourses,
  fetchSchedule,
  fetchSummary,
} from "@/services/studentService";

vi.mock("@/services/courseService");
vi.mock("@/services/submissionService");
vi.mock("@/services/studentService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { displayName: "Morgan Thibodaux", subtitle: "Finance + CS · Junior", initials: "MT" },
    logout: vi.fn(),
    restartDemo: vi.fn(),
  }),
}));

// GET /courses, the small table the record panel compares against, as on the phone.
const COURSE_TABLE = [
  { id: 1, code: "CMPS 1500", title: "Introduction to Computer Science", description: "Foundations." },
  { id: 2, code: "FINE 4170", title: "Financial Modeling", description: "Models." },
];

// GET /catalog, the Fall 2026 catalogue the phone's Courses tab lists.
const CATALOGUE = [
  {
    code: "FINE 4170",
    title: "Financial Modeling",
    credits: 3,
    creditsText: "3",
    description: "Building financial models in spreadsheets.",
    sections: [
      {
        crn: "66626",
        section: "02",
        instructor: "Vinh C Tran",
        meeting: "MW 3:30-4:45 pm",
        location: "Goldring/Woldenberg 440",
        rating: { score: 5, count: 22, difficulty: 2.6, url: "https://www.ratemyprofessors.com/professor/2836125" },
      },
    ],
  },
  {
    code: "CMPS 1500",
    title: "Introduction to Computer Science",
    credits: 4,
    creditsText: "4",
    description: "Foundations.",
    sections: [{ crn: "11111", section: "01", instructor: "A Teacher", meeting: "TR 9:30-10:45 am", rating: null }],
  },
  { code: "ACCN 3010", title: "Intermediate Accounting", credits: 3, creditsText: "3", sections: [] },
];

const renderPage = () =>
  render(
    <MemoryRouter>
      <StudentCoursesPage />
    </MemoryRouter>,
  );

const courseItem = async (code) =>
  (await screen.findAllByTestId("catalogue-course")).find((item) => within(item).queryByText(code));

describe("StudentCoursesPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchSummary.mockResolvedValue({ alumni: 3, appointments: 1, applications: 6 });
    fetchCatalog.mockResolvedValue(CATALOGUE);
    fetchCourses.mockResolvedValue(COURSE_TABLE);
    fetchSubmissions.mockResolvedValue([]);
    fetchSchedule.mockResolvedValue([]);
    fetchCompletedCourses.mockResolvedValue([]);
  });

  test("lists the catalogue with sections, ratings and Completed tags from the audit and the latest profile", async () => {
    // Arrange
    fetchCompletedCourses.mockResolvedValue([
      { code: "ACCN 3010", title: "Intermediate Accounting", term: "Spring 2026", credits: 3, grade: "A", status: "COMPLETED" },
    ]);
    fetchSubmissions.mockResolvedValue([
      { id: 1, completedCourses: "FINE 4170", createdAt: "2026-09-01T12:00:00Z" },
      { id: 2, completedCourses: "cmps-1500, ECON 1010", createdAt: "2026-11-01T12:00:00Z" },
    ]);

    // Act
    renderPage();

    // Assert
    expect(fetchCatalog).toHaveBeenCalledWith("", 50);
    const cmps = await courseItem("CMPS 1500");
    await waitFor(() => expect(within(cmps).getByText("Completed")).toBeInTheDocument());
    expect(within(await courseItem("ACCN 3010")).getByText("Completed")).toBeInTheDocument();
    const fine = await courseItem("FINE 4170");
    expect(within(fine).queryByText("Completed")).not.toBeInTheDocument();
    expect(within(fine).getByText("Section 02")).toBeInTheDocument();
    expect(within(fine).getByText("Vinh C Tran · MW 3:30-4:45 pm · Goldring/Woldenberg 440")).toBeInTheDocument();
    expect(within(fine).getByRole("link", { name: /Rate My Professors: 5.0 out of 5 from 22 ratings/ }))
      .toHaveAttribute("href", "https://www.ratemyprofessors.com/professor/2836125");
    expect(within(cmps).getByText("No RMP rating")).toBeInTheDocument();
    expect(screen.getByText("3 courses · 2 completed")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Completed courses not in the catalogue" })).getByText("ECON 1010"))
      .toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Courses/ })).toHaveAttribute("aria-current", "page");
    expect(await screen.findByRole("link", { name: /Applications\s*6/ })).toBeInTheDocument();
  });

  test("a heart saves the section to the schedule through the API", async () => {
    // Arrange
    addToSchedule.mockImplementation((entry) => Promise.resolve(entry));
    renderPage();
    const heart = await screen.findByRole("button", { name: "Save FINE 4170 section 02 to your schedule" });
    expect(heart).toHaveAttribute("aria-pressed", "false");

    // Act
    fireEvent.click(heart);

    // Assert
    expect(heart).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(addToSchedule).toHaveBeenCalledWith({
        code: "FINE 4170",
        title: "Financial Modeling",
        credits: 3,
        instructor: "Vinh C Tran",
        meeting: "MW 3:30-4:45 pm",
        section: "02",
        crn: "66626",
        rating: CATALOGUE[0].sections[0].rating,
      }),
    );
  });

  test("a heart the server refuses is undone and says so", async () => {
    // Arrange
    addToSchedule.mockRejectedValue(new Error("Could not save that. Please try again."));
    renderPage();
    const heart = await screen.findByRole("button", { name: "Save CMPS 1500 section 01 to your schedule" });

    // Act
    fireEvent.click(heart);

    // Assert
    expect(await screen.findByText("Could not save that. Check your connection and try again.")).toBeInTheDocument();
    expect(heart).toHaveAttribute("aria-pressed", "false");
  });

  test("hearts already on the schedule show as saved", async () => {
    // Arrange
    fetchSchedule.mockResolvedValue([{ code: "FINE 4170", title: "Financial Modeling", crn: "66626", section: "02" }]);

    // Act
    renderPage();

    // Assert
    const heart = await screen.findByRole("button", { name: "Save FINE 4170 section 02 to your schedule" });
    await waitFor(() => expect(heart).toHaveAttribute("aria-pressed", "true"));
  });

  test("typing a search asks the catalogue for it", async () => {
    // Arrange
    renderPage();
    await screen.findByText("Section 02");
    fetchCatalog.mockResolvedValue([CATALOGUE[1]]);

    // Act
    fireEvent.change(screen.getByRole("searchbox", { name: "Search courses" }), { target: { value: "cmps" } });

    // Assert
    await waitFor(() => expect(fetchCatalog).toHaveBeenLastCalledWith("cmps", 50));
    await waitFor(() => expect(screen.queryByText("Section 02")).not.toBeInTheDocument());
    expect(screen.getByText("Section 01")).toBeInTheDocument();
  });

  test("with no submission the record panel asks for one", async () => {
    // Arrange
    fetchSubmissions.mockResolvedValue([]);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByRole("link", { name: "Submit one" })).toHaveAttribute("href", "/profiles");
    expect(screen.queryByText("Completed")).not.toBeInTheDocument();
  });

  test("a failed catalogue load can be retried", async () => {
    // Arrange
    fetchCatalog
      .mockRejectedValueOnce(new Error("Unable to load the catalogue. Please try again."))
      .mockResolvedValue(CATALOGUE);
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load the catalogue. Please try again.");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findByText("Section 02")).toBeInTheDocument();
    expect(fetchCatalog).toHaveBeenCalledTimes(2);
  });
});
