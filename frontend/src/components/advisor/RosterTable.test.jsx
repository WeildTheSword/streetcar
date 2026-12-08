import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { RosterCsvButton, RosterTable, StudentsHeader } from "./RosterTable";
import { downloadText } from "@/lib/csv";
import { startHuddle } from "@/services/huddleService";

vi.mock("@/services/huddleService", () => ({
  fetchHuddle: vi.fn(() => Promise.resolve(null)),
  joinHuddle: vi.fn(() => Promise.resolve(null)),
  leaveHuddle: vi.fn(() => Promise.resolve(null)),
  startHuddle: vi.fn(),
  finishAppointment: vi.fn(),
}));
vi.mock("@/lib/csv", async (importOriginal) => ({ ...(await importOriginal()), downloadText: vi.fn() }));

const ROWS = [
  { id: 4, name: "Chris Boudreaux", email: "chris@tulane.edu", classYear: "2027", submissions: 2,
    applications: 14, offers: 1, appointments: 4, conversations: 5, resume: true },
  { id: 2, name: "Morgan Thibodaux", email: "morgan@tulane.edu", classYear: null, submissions: 0,
    applications: 0, offers: 0, appointments: 1, conversations: 2, resume: false },
];

function Where() {
  const location = useLocation();
  return <output aria-label="Location">{location.pathname + location.search}</output>;
}

const renderTable = (rows = ROWS, total = rows.length) =>
  render(
    <MemoryRouter initialEntries={["/advisor/students"]}>
      <RosterTable rows={rows} total={total} />
      <Where />
    </MemoryRouter>,
  );

describe("RosterTable", () => {
  beforeEach(() => vi.clearAllMocks());

  test("shows the report's columns for every student, with their profile counts", () => {
    // Arrange + Act
    renderTable();

    // Assert
    const headings = screen.getAllByRole("columnheader").map((cell) => cell.textContent);
    expect(headings).toEqual([
      "Student", "Class", "Profiles", "Applications", "Offers", "Sessions", "Conversations", "Resume", "Huddle",
    ]);
    const chris = screen.getByRole("row", { name: /Chris Boudreaux/ });
    expect(within(chris).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "CBChris Boudreauxchris@tulane.edu", "2027", "2", "14", "1", "4", "5", "On file", "",
    ]);
    const morgan = screen.getByRole("row", { name: /Morgan Thibodaux/ });
    expect(within(morgan).getByText("None")).toBeInTheDocument();
    expect(screen.getByText("Showing 2 of 2 accounts · choose a row to open the record")).toBeInTheDocument();
  });

  test("choosing a row opens that student's record", () => {
    // Arrange
    renderTable();

    // Act
    fireEvent.click(within(screen.getByRole("row", { name: /Morgan Thibodaux/ })).getByText("morgan@tulane.edu"));

    // Assert
    expect(screen.getByRole("status", { name: "Location" })).toHaveTextContent("/advisor/students?student=2");
  });

  test("each row has its own Start huddle icon button, which starts one with that student and stays put", async () => {
    // Arrange
    startHuddle.mockResolvedValue({ appointmentId: 9 });
    renderTable();
    const chris = screen.getByRole("row", { name: /Chris Boudreaux/ });

    // Act
    fireEvent.click(within(chris).getByRole("button", { name: "Start huddle" }));

    // Assert
    expect(screen.getAllByRole("button", { name: "Start huddle" })).toHaveLength(2);
    await waitFor(() => expect(startHuddle).toHaveBeenCalledWith(4));
    expect(screen.getByRole("status", { name: "Location" })).toHaveTextContent(/^\/advisor\/students$/);
  });

  test("with no students it says so", () => {
    // Arrange + Act
    renderTable([], 0);

    // Assert
    expect(screen.getByText("No student accounts yet.")).toBeInTheDocument();
  });

  test("Download CSV saves the report's nine columns, one line per student", () => {
    // Arrange
    render(<RosterCsvButton rows={ROWS} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));

    // Assert
    expect(downloadText).toHaveBeenCalledTimes(1);
    const [filename, csv] = downloadText.mock.calls[0];
    expect(filename).toMatch(/^streetcar-students-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(csv.split("\r\n")).toEqual([
      "Name,Email,Class year,Profiles,Applications,Offers,Sessions,Conversations,Resume",
      "Chris Boudreaux,chris@tulane.edu,2027,2,14,1,4,5,Yes",
      "Morgan Thibodaux,morgan@tulane.edu,,0,0,0,1,2,No",
      "",
    ]);
  });

  test("Download CSV is off until there is a student to save", () => {
    // Arrange + Act
    render(<RosterCsvButton rows={[]} />);

    // Assert
    expect(screen.getByRole("button", { name: "Download CSV" })).toBeDisabled();
  });
});

describe("StudentsHeader", () => {
  const renderHeader = (props) =>
    render(
      <MemoryRouter initialEntries={["/advisor/students?tab=insights"]}>
        <StudentsHeader {...props} />
        <Where />
      </MemoryRouter>,
    );

  test("shows the title, the line, the crumbs and the three tabs with the current one marked", () => {
    // Arrange + Act
    renderHeader({
      tab: "insights",
      title: "INSIGHTS.",
      lede: "HOW APPLICATIONS ARE CONVERTING.",
      crumbs: [{ label: "Students", to: "/advisor/students" }, { label: "Outcomes" }],
    });

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "INSIGHTS." })).toBeInTheDocument();
    expect(screen.getByText("HOW APPLICATIONS ARE CONVERTING.")).toBeInTheDocument();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Students" })).toHaveAttribute("href", "/advisor/students");
    expect(within(crumbs).getByText("Outcomes")).toHaveAttribute("aria-current", "page");
    const tabs = within(screen.getByRole("navigation", { name: "Students views" })).getAllByRole("link");
    expect(tabs.map((link) => link.textContent)).toEqual(["Roster", "Profiles", "Insights"]);
    expect(tabs[2]).toHaveAttribute("aria-current", "page");
  });

  test("the Roster tab goes back to the roster", () => {
    // Arrange
    renderHeader({ tab: "insights", title: "INSIGHTS." });

    // Act
    fireEvent.click(screen.getByRole("link", { name: "Roster" }));

    // Assert
    expect(screen.getByRole("status", { name: "Location" })).toHaveTextContent(/^\/advisor\/students$/);
  });
});
