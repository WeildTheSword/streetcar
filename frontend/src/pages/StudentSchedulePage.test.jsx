import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { StudentSchedulePage } from "./StudentSchedulePage";
import { fetchTermCatalog } from "@/services/courseService";
import { fetchSubmissions } from "@/services/submissionService";
import {
  addToSchedule,
  fetchCompletedCourses,
  fetchSchedule,
  fetchSummary,
  removeFromSchedule,
} from "@/services/studentService";

vi.mock("@/services/studentService");
vi.mock("@/services/courseService");
vi.mock("@/services/submissionService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { displayName: "Morgan Thibodaux", subtitle: "Finance + CS · Junior", initials: "MT" },
    logout: vi.fn(),
  }),
}));

// Saved for next term: two picks that clash on Monday and Wednesday.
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

// On the schedule because the transcript has it in progress this term (SCRUM-188).
const TAKING = {
  code: "FINE 4110",
  title: "Investments in Equities",
  credits: 3,
  instructor: "Landon J Ross",
  meeting: "TR 10:00-11:15 am",
  section: "01",
  crn: "40001",
  rating: null,
};

// GET /me/completed-courses: the record from the transcript saved at onboarding.
const RECORD = [
  { code: "FINE 4110", title: "Investments in Equities", term: "2026 Fall", grade: null, credits: 3, status: "IN_PROGRESS", inCatalogue: true },
  { code: "FINE 3010", title: "Financial Management", term: "Spring 2025", grade: "A", credits: 3, status: "COMPLETED", inCatalogue: true },
  { code: "MATH 1220", title: "Calculus II", term: "Spring 2025", grade: "B+", credits: 4, status: "COMPLETED", inCatalogue: false },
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

function WhereAmI() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

const PLANNING = "/student/courses?term=202710&tab=schedule";
const NOW = "/student/courses?term=202630&tab=schedule";
const SPRING_2025 = "/student/courses?term=202510&tab=schedule";

const renderPage = (entry = PLANNING) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <StudentSchedulePage />
      <WhereAmI />
    </MemoryRouter>,
  );

describe("StudentSchedulePage (Courses > My schedule)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchSummary.mockResolvedValue({ alumni: 3, appointments: 1, applications: 6 });
    fetchSchedule.mockResolvedValue([...SAVED, TAKING]);
    fetchCompletedCourses.mockResolvedValue(RECORD);
    fetchSubmissions.mockResolvedValue([]);
    fetchTermCatalog.mockImplementation((term) => Promise.resolve({ courses: [], shown: term }));
  });

  test("the header: COURSES, the tabs with My schedule current, and the semester dropdown", async () => {
    // Arrange + Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "COURSES." })).toBeInTheDocument();
    expect(screen.getByText("The catalogue, your schedule and your record in one place.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My schedule" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Catalogue" })).toHaveAttribute("href", "/student/courses?term=202710&tab=catalogue");
    expect(screen.queryByText("Past courses")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Semester: Spring 2027/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Courses" })).toHaveAttribute("aria-current", "page");
    await screen.findAllByTestId("schedule-item");
  });

  test("planning: the saved picks by day with free days, the conflict alert, RMP lines, and credits only in the card meta", async () => {
    // Arrange + Act
    renderPage();

    // Assert
    expect(await screen.findAllByTestId("schedule-item")).toHaveLength(2);
    expect(screen.getByRole("alert")).toHaveTextContent("Time conflict");
    expect(screen.getByRole("alert")).toHaveTextContent("FINE 4170 overlaps ACCN 4130");
    const monday = screen.getByRole("region", { name: "Monday" });
    expect(within(monday).getByText("FINE 4170")).toBeInTheDocument();
    expect(within(monday).getByText("3:30 pm to 4:45 pm")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Tuesday" })).getByText("Free")).toBeInTheDocument();
    expect(screen.queryByText("FINE 4110 · Investments in Equities")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Rate My Professors: 5.0 out of 5/ })).toBeInTheDocument();
    expect(screen.getByText("2 courses, 6 credits")).toBeInTheDocument();
    expect(screen.getByText("2 saved, 1 clash")).toBeInTheDocument();
    expect(screen.queryByText(/Fall 2026 · \d+ credits/)).not.toBeInTheDocument();
  });

  test("planning: a heart takes a course off the schedule through the API", async () => {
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

  test("planning with nothing saved: Heart a course to plan it.", async () => {
    // Arrange
    fetchSchedule.mockResolvedValue([TAKING]);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("Heart a course to plan it.")).toBeInTheDocument();
    expect(screen.queryByTestId("schedule-item")).not.toBeInTheDocument();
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

  test("planning: a course with several sections and no meeting offers to choose its section, and the choice replaces it", async () => {
    // Arrange
    fetchSchedule.mockResolvedValue([EBIO]);
    fetchTermCatalog.mockImplementation((term) =>
      Promise.resolve({
        courses: [
          { code: "EBIO 1015", title: "Other", credits: 1, sections: EBIO_SECTIONS },
          { code: "EBIO 1010", title: "Principles of Biology", credits: 4, sections: EBIO_SECTIONS },
        ],
        shown: term,
      }),
    );
    addToSchedule.mockResolvedValue(null);
    removeFromSchedule.mockResolvedValue(null);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Choose your section" }));

    // Act
    fireEvent.click(await screen.findByRole("button", { name: /TR 1:00-2:15 pm · Sam Carter/ }));

    // Assert
    expect(fetchTermCatalog).toHaveBeenCalledWith(expect.objectContaining({ code: "202710" }), "EBIO 1010", 10);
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
    fetchTermCatalog.mockImplementation((term) =>
      Promise.resolve({ courses: [{ code: "EBIO 1010", title: "Principles of Biology", sections: [EBIO_SECTIONS[0]] }], shown: term }),
    );

    // Act
    renderPage();

    // Assert
    await screen.findAllByTestId("schedule-item");
    await waitFor(() => expect(fetchTermCatalog).toHaveBeenCalledWith(expect.objectContaining({ code: "202710" }), "EBIO 1010", 10));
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

  test("now: the week grid of in-progress courses, enrolled and without hearts", async () => {
    // Arrange + Act
    renderPage(NOW);

    // Assert
    const enrolled = await screen.findByRole("region", { name: "Enrolled · Fall 2026" });
    expect(within(enrolled).getByText("FINE 4110 · Investments in Equities")).toBeInTheDocument();
    expect(within(enrolled).getByText("In progress")).toBeInTheDocument();
    expect(within(enrolled).getByText("1 course, 3 credits")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Tuesday" })).getByText("FINE 4110")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Monday" })).getByText("Free")).toBeInTheDocument();
    expect(screen.queryByText("FINE 4170")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /from your schedule|to your schedule/ })).not.toBeInTheDocument();
    expect(screen.getByText("You are taking these now, so there are no hearts here. Grades arrive when the term ends.")).toBeInTheDocument();
  });

  test("now with nothing in progress on file says so", async () => {
    // Arrange
    fetchCompletedCourses.mockResolvedValue([]);
    fetchSchedule.mockResolvedValue(SAVED);

    // Act
    renderPage(NOW);

    // Assert
    expect(await screen.findByText("No courses in progress on file for Fall 2026.")).toBeInTheDocument();
  });

  test("a past term: its courses from the record with grades, credits and GPA, no grid, and the academic profile check", async () => {
    // Arrange
    fetchSubmissions.mockResolvedValue([{ id: 1, completedCourses: "FINE 3010, MATH 1220", createdAt: "2026-11-12T15:00:00Z" }]);

    // Act
    renderPage(SPRING_2025);

    // Assert
    const card = await screen.findByRole("region", { name: "Taken · Spring 2025" });
    expect(within(card).getByText("FINE 3010 · Financial Management")).toBeInTheDocument();
    expect(within(card).getByText("B+")).toBeInTheDocument();
    expect(within(card).getByText("Not in the catalogue")).toBeInTheDocument();
    expect(within(card).getByTestId("term-credits")).toHaveTextContent("7credits");
    expect(within(card).getByTestId("term-gpa")).toHaveTextContent("3.62term GPA");
    expect(screen.getByText("Class times are not on file for past terms.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Monday" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Update past courses" })).toHaveAttribute(
      "href",
      `/onboarding?step=transcript&return=${encodeURIComponent("/student/courses?term=202510&tab=schedule")}`,
    );
    const check = screen.getByRole("region", { name: "Checked against your academic profile" });
    expect(await within(check).findByText(/Spring 2025 matches\.$/)).toBeInTheDocument();
    expect(within(check).getByRole("button", { name: "Open academic profile" })).toBeInTheDocument();
    expect(screen.getByText("Catalogue")).toHaveAttribute("aria-disabled", "true");
  });

  test("a past term reached from Catalogue says it opened here, with a way back to the planning catalogue", async () => {
    // Arrange + Act
    render(
      <MemoryRouter initialEntries={[{ pathname: "/student/courses", search: "?term=202510&tab=schedule", state: { fromCatalogue: true } }]}>
        <StudentSchedulePage />
      </MemoryRouter>,
    );

    // Assert
    const note = await screen.findByTestId("opened-note");
    expect(note).toHaveTextContent("Spring 2025 opened in My schedule. The catalogue lists terms you can still take.");
    expect(within(note).getByRole("link", { name: "Back to the Spring 2027 catalogue" })).toHaveAttribute(
      "href",
      "/student/courses?term=202710&tab=catalogue",
    );
  });

  test("a past term opened directly has no such note", async () => {
    // Arrange + Act
    renderPage(SPRING_2025);

    // Assert
    await screen.findByRole("region", { name: "Taken · Spring 2025" });
    expect(screen.queryByTestId("opened-note")).not.toBeInTheDocument();
  });

  test("choosing a past term in the dropdown shows it", async () => {
    // Arrange
    renderPage(NOW);
    await screen.findByRole("region", { name: "Enrolled · Fall 2026" });
    fireEvent.click(screen.getByRole("button", { name: /Semester: Fall 2026/ }));

    // Act
    fireEvent.click(screen.getByRole("option", { name: /Spring 2025/ }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent(SPRING_2025);
    expect(await screen.findByRole("region", { name: "Taken · Spring 2025" })).toBeInTheDocument();
  });
});
