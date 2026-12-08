import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { StudentCoursesPage } from "./StudentCoursesPage";
import { fetchCourses, fetchTermCatalog } from "@/services/courseService";
import { fetchSubmissions } from "@/services/submissionService";
import { fetchStudent } from "@/services/api";
import {
  addToSchedule,
  fetchCompletedCourses,
  fetchSchedule,
  fetchSummary,
} from "@/services/studentService";
import { CURRENT_TERM } from "@/lib/terms";

vi.mock("@/services/courseService");
vi.mock("@/services/submissionService");
vi.mock("@/services/studentService");
vi.mock("@/services/api");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { profileId: "morgan-thibodaux", displayName: "Morgan Thibodaux", subtitle: "Finance + CS · Junior", initials: "MT" },
    logout: vi.fn(),
  }),
}));

// GET /courses, the graded MVP's course table: the Core list chip keeps only these.
const COURSE_TABLE = [
  { id: 1, code: "CMPS 1500", title: "Introduction to Computer Science", description: "Foundations." },
  { id: 2, code: "FINE 4170", title: "Financial Modeling", description: "Models." },
];

// GET /catalog?term=, a term's catalogue with sections and RateMyProfessors ratings.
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

// GET /students/{id}: `courses` are the recommended courses, ranked by fit.
const RECOMMENDED = [
  { code: "ACCN 4130", title: "Financial Statement Analysis", credits: 3, why: "Reads filings the way a deal team does.", instructor: "Deen Kemsley", meeting: "TR 3:30-4:45 pm", fit: "A" },
];

function WhereAmI() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

const renderPage = (url = "/student/courses") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <StudentCoursesPage />
      <WhereAmI />
    </MemoryRouter>,
  );

const PLANNING_URL = "/student/courses?term=202710&tab=catalogue";

const courseItem = async (code) =>
  (await screen.findAllByTestId("catalogue-course")).find((item) => within(item).queryByText(code));

const follows = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("StudentCoursesPage (Courses > Catalogue)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    fetchSummary.mockResolvedValue({ alumni: 3, appointments: 1, applications: 6 });
    fetchTermCatalog.mockImplementation((term) => Promise.resolve({ courses: CATALOGUE, shown: term }));
    fetchCourses.mockResolvedValue(COURSE_TABLE);
    fetchSubmissions.mockResolvedValue([]);
    fetchSchedule.mockResolvedValue([]);
    fetchCompletedCourses.mockResolvedValue([]);
    fetchStudent.mockResolvedValue({ courses: RECOMMENDED });
  });
  afterEach(() => {
    localStorage.clear();
  });

  test("the header: heavy caps COURSES, the subtitle, Catalogue and My schedule tabs, the semester dropdown on Fall 2026", async () => {
    // Arrange + Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "COURSES." })).toBeInTheDocument();
    expect(screen.getByText("The catalogue, your schedule and your record in one place.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Catalogue" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "My schedule" })).toBeInTheDocument();
    expect(screen.queryByText("Past courses")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Semester: Fall 2026/ })).toBeInTheDocument();
    await waitFor(() => expect(fetchTermCatalog).toHaveBeenCalledWith(expect.objectContaining({ code: "202630" }), "", 50));
    expect(screen.getByRole("link", { name: /Courses/ })).toHaveAttribute("aria-current", "page");
  });

  test("the current term lists courses with sections, ratings and Completed tags, the source line, and no hearts", async () => {
    // Arrange
    fetchCompletedCourses.mockResolvedValue([
      { code: "ACCN 3010", title: "Intermediate Accounting", term: "Spring 2026", credits: 3, grade: "A", status: "COMPLETED" },
    ]);
    fetchSubmissions.mockResolvedValue([
      { id: 1, completedCourses: "FINE 4170", createdAt: "2026-09-01T12:00:00Z" },
      { id: 2, completedCourses: "cmps-1500, ECON 1010", createdAt: "2026-11-01T12:00:00Z" },
    ]);

    // Act
    renderPage("/student/courses?term=202630&tab=catalogue");

    // Assert
    const cmps = await courseItem("CMPS 1500");
    await waitFor(() => expect(within(cmps).getByText("Completed")).toBeInTheDocument());
    expect(within(cmps).getByText("Introduction to Computer Science")).toBeInTheDocument();
    expect(within(cmps).getByText("4 credits")).toBeInTheDocument();
    expect(within(cmps).getByText("Foundations.")).toBeInTheDocument();
    expect(within(await courseItem("ACCN 3010")).getByText("Completed")).toBeInTheDocument();
    const fine = await courseItem("FINE 4170");
    expect(within(fine).queryByText("Completed")).not.toBeInTheDocument();
    expect(within(fine).getByText("Section 02")).toBeInTheDocument();
    expect(within(fine).getByText("Vinh C Tran · MW 3:30-4:45 pm · Goldring/Woldenberg 440")).toBeInTheDocument();
    expect(within(fine).getByRole("link", { name: /Rate My Professors: 5.0 out of 5 from 22 ratings/ }))
      .toHaveAttribute("href", "https://www.ratemyprofessors.com/professor/2836125");
    expect(within(cmps).getByText("No RMP rating")).toBeInTheDocument();
    expect(screen.getByText("3 courses · 2 completed")).toBeInTheDocument();
    expect(screen.getByText("Fall 2026 · from tulanecourses.com")).toBeInTheDocument();
    expect(screen.getByTestId("browse-note")).toHaveTextContent(
      "Fall 2026 is under way, so this list is to browse. To plan with hearts, choose Spring 2027.",
    );
    expect(screen.queryByRole("button", { name: /to your schedule/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /Recommended for you/ })).not.toBeInTheDocument();
  });

  test("the planning term leads with Recommended for you, then search and the list, with hearts", async () => {
    // Arrange + Act
    renderPage(PLANNING_URL);

    // Assert
    const strip = await screen.findByRole("region", { name: "Recommended for you · Spring 2027" });
    expect(within(strip).getByText("Financial Statement Analysis")).toBeInTheDocument();
    expect(within(strip).getByRole("img", { name: "Fit for your target role: 4 of 5" })).toBeInTheDocument();
    expect(follows(strip, screen.getByRole("searchbox", { name: "Search courses" }))).toBe(true);
    expect(await screen.findByRole("button", { name: "Save FINE 4170 section 02 to your schedule" })).toBeInTheDocument();
    expect(fetchTermCatalog).toHaveBeenCalledWith(expect.objectContaining({ code: "202710" }), "", 50);
    expect(screen.getByText("Spring 2027 · from tulanecourses.com")).toBeInTheDocument();
    expect(screen.queryByText(/courses are not in yet/)).not.toBeInTheDocument();
  });

  test("while Spring 2027 is not in, Fall 2026 is shown in its place and marked as such", async () => {
    // Arrange
    fetchTermCatalog.mockResolvedValue({ courses: CATALOGUE, shown: CURRENT_TERM });

    // Act
    renderPage(PLANNING_URL);

    // Assert
    expect(await screen.findByText("Spring 2027 courses are not in yet. Fall 2026 is shown until they are.")).toBeInTheDocument();
    expect(screen.getByText("Fall 2026 · from tulanecourses.com")).toBeInTheDocument();
    expect(await courseItem("FINE 4170")).toBeInTheDocument();
  });

  test("a heart on the planning term saves the section to the schedule through the API", async () => {
    // Arrange
    addToSchedule.mockImplementation((entry) => Promise.resolve(entry));
    renderPage(PLANNING_URL);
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

  test("a recommended course's heart puts it on the schedule", async () => {
    // Arrange
    addToSchedule.mockImplementation((entry) => Promise.resolve(entry));
    renderPage(PLANNING_URL);

    // Act
    fireEvent.click(await screen.findByRole("button", { name: "Save ACCN 4130 to your schedule" }));

    // Assert
    await waitFor(() =>
      expect(addToSchedule).toHaveBeenCalledWith(expect.objectContaining({ code: "ACCN 4130", meeting: "TR 3:30-4:45 pm" })),
    );
  });

  test("a heart the server refuses is undone and says so", async () => {
    // Arrange
    addToSchedule.mockRejectedValue(new Error("Could not save that. Please try again."));
    renderPage(PLANNING_URL);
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
    renderPage(PLANNING_URL);

    // Assert
    const heart = await screen.findByRole("button", { name: "Save FINE 4170 section 02 to your schedule" });
    await waitFor(() => expect(heart).toHaveAttribute("aria-pressed", "true"));
  });

  test("typing a search asks the term's catalogue for it", async () => {
    // Arrange
    renderPage(PLANNING_URL);
    await screen.findByText("Section 02");
    fetchTermCatalog.mockImplementation((term) => Promise.resolve({ courses: [CATALOGUE[1]], shown: term }));

    // Act
    fireEvent.change(screen.getByRole("searchbox", { name: "Search courses" }), { target: { value: "cmps" } });

    // Assert
    await waitFor(() =>
      expect(fetchTermCatalog).toHaveBeenLastCalledWith(expect.objectContaining({ code: "202710" }), "cmps", 50),
    );
    await waitFor(() => expect(screen.queryByText("Section 02")).not.toBeInTheDocument());
    expect(screen.getByText("Section 01")).toBeInTheDocument();
  });

  test("the Core list chip keeps only the courses in GET /courses", async () => {
    // Arrange
    renderPage();
    expect(await courseItem("ACCN 3010")).toBeInTheDocument();
    await waitFor(() => expect(fetchCourses).toHaveBeenCalled());

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Core list" }));

    // Assert
    expect(screen.getByRole("button", { name: "Core list" })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(screen.getAllByTestId("catalogue-course")).toHaveLength(2));
    expect(screen.queryByText("Intermediate Accounting")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getAllByTestId("catalogue-course")).toHaveLength(3);
  });

  describe("Core list on the full catalogue, where a first page of 50 holds none of the core courses", () => {
    // 50 code-ordered rows, all before CMPS 1500, as GET /catalog gives them with an empty search.
    const FIRST_PAGE = Array.from({ length: 50 }, (_, i) => ({
      code: `AAAA ${1000 + i}`,
      title: `Filler course ${i}`,
      credits: 3,
      creditsText: "3",
      sections: [],
    }));
    // A search for a code also finds its lab, which Core list leaves out.
    const LAB = { code: "CMPS 1500L", title: "Introduction to Computer Science Lab", credits: 1, creditsText: "1", sections: [] };
    const byQuery = (query) =>
      query === "CMPS 1500" ? [LAB, CATALOGUE[1]] : query === "FINE 4170" ? [CATALOGUE[0]] : query ? [] : FIRST_PAGE;

    beforeEach(() => {
      fetchTermCatalog.mockImplementation((term, query) => Promise.resolve({ courses: byQuery(query), shown: term }));
    });

    test("Core list still shows every GET /courses course in the term", async () => {
      // Arrange
      renderPage();
      expect(await courseItem("AAAA 1000")).toBeInTheDocument();
      await waitFor(() => expect(fetchCourses).toHaveBeenCalled());

      // Act
      fireEvent.click(screen.getByRole("button", { name: "Core list" }));

      // Assert
      expect(await courseItem("CMPS 1500")).toBeInTheDocument();
      expect(await courseItem("FINE 4170")).toBeInTheDocument();
      expect(screen.getAllByTestId("catalogue-course")).toHaveLength(2);
      expect(screen.queryByText("No core list courses match.")).not.toBeInTheDocument();
      expect(fetchTermCatalog).toHaveBeenCalledWith(expect.objectContaining({ code: "202630" }), "CMPS 1500", 50);
    });

    test("Core list keeps to the search box", async () => {
      // Arrange
      renderPage();
      await waitFor(() => expect(fetchCourses).toHaveBeenCalled());
      fireEvent.click(screen.getByRole("button", { name: "Core list" }));
      expect(await courseItem("FINE 4170")).toBeInTheDocument();

      // Act
      fireEvent.change(screen.getByRole("searchbox", { name: "Search courses" }), { target: { value: "financial" } });

      // Assert
      await waitFor(() => expect(screen.queryByText("Introduction to Computer Science")).not.toBeInTheDocument());
      expect(screen.getAllByTestId("catalogue-course")).toHaveLength(1);
      expect(await courseItem("FINE 4170")).toBeInTheDocument();
    });

    test("Core list on an empty Spring 2027 shows the Fall 2026 core courses, marked as such", async () => {
      // Arrange
      fetchTermCatalog.mockImplementation((term, query) => Promise.resolve({ courses: byQuery(query), shown: CURRENT_TERM }));
      renderPage(PLANNING_URL);
      await waitFor(() => expect(fetchCourses).toHaveBeenCalled());

      // Act
      fireEvent.click(screen.getByRole("button", { name: "Core list" }));

      // Assert
      expect(await courseItem("CMPS 1500")).toBeInTheDocument();
      expect(await courseItem("FINE 4170")).toBeInTheDocument();
      expect(screen.getByText("Spring 2027 courses are not in yet. Fall 2026 is shown until they are.")).toBeInTheDocument();
      expect(fetchTermCatalog).toHaveBeenCalledWith(expect.objectContaining({ code: "202710" }), "FINE 4170", 50);
    });
  });

  test("a failed catalogue load can be retried", async () => {
    // Arrange
    fetchTermCatalog
      .mockRejectedValueOnce(new Error("Unable to load the catalogue. Please try again."))
      .mockImplementation((term) => Promise.resolve({ courses: CATALOGUE, shown: term }));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load the catalogue. Please try again.");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findByText("Section 02")).toBeInTheDocument();
    expect(fetchTermCatalog).toHaveBeenCalledTimes(2);
  });

  test("choosing a term in the dropdown sets ?term=", async () => {
    // Arrange
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Semester: Fall 2026/ }));

    // Act
    fireEvent.click(screen.getByRole("option", { name: /Spring 2027/ }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent("/student/courses?term=202710&tab=catalogue");
    await waitFor(() => expect(fetchTermCatalog).toHaveBeenCalledWith(expect.objectContaining({ code: "202710" }), "", 50));
  });

  test("opened with ?tour=2, Dawn shows step 2 of 4 on Recommended for you, and Next goes back to My Path for step 3", async () => {
    // Arrange
    renderPage("/student/courses?tour=2");
    const strip = await screen.findByRole("region", { name: "Recommended for you · Spring 2027" });
    expect(strip).toHaveAttribute("data-tour", "recommended");
    const guide = screen.getByTestId("dawn-guide");
    expect(within(guide).getByText("Courses ranked by fit")).toBeInTheDocument();
    expect(within(guide).getByText(/Recommended for you: the Spring 2027 courses/)).toBeInTheDocument();
    expect(within(guide).getByText("2 of 4")).toBeInTheDocument();
    // The address forgets the step, and keeps the planning term it opened on.
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/student/courses?term=202710&tab=catalogue"));

    // Act
    fireEvent.click(within(guide).getByRole("button", { name: "Next" }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent("/student?tour=3");
  });

  test("without ?tour=2 no guide shows", async () => {
    // Arrange + Act
    renderPage(PLANNING_URL);

    // Assert
    await screen.findByRole("region", { name: "Recommended for you · Spring 2027" });
    expect(screen.queryByTestId("dawn-guide")).not.toBeInTheDocument();
  });
});
