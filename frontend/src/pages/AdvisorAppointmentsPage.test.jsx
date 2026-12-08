import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AdvisorAppointmentsPage } from "./AdvisorAppointmentsPage";
import {
  cancelAppointment,
  createAppointment,
  fetchAppointments,
  fetchPerformance,
  fetchStudents,
} from "@/services/advisorService";

vi.mock("@/services/advisorService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { displayName: "Bill Hudlow", subtitle: "Freeman · Consultant", initials: "BH" },
    logout: vi.fn(),
  }),
}));

// The page is drawn at 9:00 AM on Tuesday, November 17, 2026, before Morgan's 11:30.
const NOW = new Date(2026, 10, 17, 9, 0);

const MORGAN_AT_1130 = {
  id: 1,
  studentId: 2,
  studentName: "Morgan Thibodaux",
  initials: "MT",
  startsAt: new Date(2026, 10, 17, 11, 30).toISOString(),
  tags: ["Interview Thursday"],
  notes: null,
  endedAt: null,
};

const PERFORMANCE = {
  students: 2, appointmentsTotal: 6, upcoming: 2, completed: 4, thisWeek: 1, studentsSeen: 1, coveragePercent: 50,
  weeks: [{ weekStart: "2026-11-16", appointments: 1 }],
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdvisorAppointmentsPage />
    </MemoryRouter>,
  );

describe("AdvisorAppointmentsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(Date, "now").mockReturnValue(NOW.getTime());
    fetchStudents.mockResolvedValue([
      { id: 2, name: "Morgan Thibodaux", email: "morgan@tulane.edu", submissionCount: 1 },
      { id: 4, name: "Chris Boudreaux", email: "chris@tulane.edu", submissionCount: 0 },
    ]);
    fetchPerformance.mockResolvedValue(PERFORMANCE);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("renders Today > Sessions with the tiles and the advisor's booked sessions by day", async () => {
    // Arrange
    fetchAppointments.mockResolvedValue([MORGAN_AT_1130]);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("Interview Thursday")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "SESSIONS." })).toBeInTheDocument();
    expect(screen.getByText("ONE TODAY. MORGAN IS NEXT.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sessions" })).toHaveAttribute("aria-current", "page");
    const today = screen.getByRole("group", { name: "Today, Tue Nov 17" });
    expect(within(today).getByText("Morgan Thibodaux")).toBeInTheDocument();
    expect(await screen.findByText("Sessions this term")).toBeInTheDocument();
    expect(screen.getByText("4 completed")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 students seen")).toBeInTheDocument();
  });

  test("booking a student adds the new session to the list, marked Just booked", async () => {
    // Arrange
    fetchAppointments.mockResolvedValue([]);
    createAppointment.mockResolvedValue({
      id: 7,
      studentId: 4,
      studentName: "Chris Boudreaux",
      initials: "CB",
      startsAt: new Date(2026, 10, 18, 14, 0).toISOString(),
      tags: ["First session"],
      notes: null,
      endedAt: null,
    });
    renderPage();
    await screen.findByText("No sessions booked.");

    // Act
    fireEvent.change(screen.getByLabelText("Student"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Date and time"), { target: { value: "2026-11-18T14:00" } });
    fireEvent.change(screen.getByLabelText("Tags"), { target: { value: "First session" } });
    fireEvent.click(screen.getByRole("button", { name: "Book session" }));

    // Assert
    const row = await screen.findByRole("group", { name: "Wed Nov 18" });
    expect(within(row).getByText("First session")).toBeInTheDocument();
    expect(within(row).getByText("Just booked")).toBeInTheDocument();
    expect(createAppointment).toHaveBeenCalledWith({
      studentId: 4,
      startsAt: new Date("2026-11-18T14:00").toISOString(),
      tags: "First session",
    });
  });

  test("a refused booking shows the server's message", async () => {
    // Arrange
    fetchAppointments.mockResolvedValue([]);
    createAppointment.mockRejectedValue(new Error("That student does not exist."));
    renderPage();
    await screen.findByText("No sessions booked.");

    // Act
    fireEvent.change(screen.getByLabelText("Student"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Date and time"), { target: { value: "2026-11-18T14:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Book session" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("That student does not exist.");
  });

  test("cancelling asks once more, then removes the session", async () => {
    // Arrange
    fetchAppointments.mockResolvedValue([MORGAN_AT_1130]);
    cancelAppointment.mockResolvedValue(null);
    renderPage();
    await screen.findByText("Interview Thursday");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm cancel" }));

    // Assert
    await waitFor(() => expect(screen.queryByText("Interview Thursday")).not.toBeInTheDocument());
    expect(cancelAppointment).toHaveBeenCalledWith(1);
  });

  test("a failed load says so", async () => {
    // Arrange
    fetchAppointments.mockRejectedValue(new Error("Unable to load appointments. Please try again."));

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("Unable to load appointments. Please try again.")).toBeInTheDocument();
  });
});
