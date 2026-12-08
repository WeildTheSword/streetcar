import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { CoursesHeader, SemesterSelect } from "./SemesterSelect";
import { termsFor } from "@/lib/terms";

const RECORD = [
  { code: "FINE 3010", title: "Financial Management", term: "Spring 2025", grade: "A", credits: 3, status: "COMPLETED" },
  { code: "MATH 1220", title: "Calculus II", term: "Spring 2025", grade: "A", credits: 4, status: "COMPLETED" },
  { code: "ECON 1010", title: "Principles of Economics", term: "Fall 2025", grade: null, credits: 6, status: "TRANSFER" },
  { code: "FINE 4110", title: "Investments in Equities", term: "2026 Fall", grade: null, credits: 3, status: "IN_PROGRESS" },
];
const PLANNED = [{ code: "FINE 4170", credits: 3 }, { code: "ACCN 4130", credits: 3 }];
const TERMS = termsFor(RECORD);

function WhereAmI() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

const renderSelect = (value = "202630", onChange = vi.fn()) =>
  render(
    <MemoryRouter>
      <SemesterSelect terms={TERMS} value={value} onChange={onChange} record={RECORD} planned={PLANNED} />
    </MemoryRouter>,
  );

describe("SemesterSelect", () => {
  test("shows the chosen term and its tag, closed", () => {
    // Arrange + Act
    renderSelect();

    // Assert
    const button = screen.getByRole("button", { name: /Semester: Fall 2026/ });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(within(button).getByText("Now")).toBeInTheDocument();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  test("open, it groups Upcoming, Current and Past, each with its meta, tags and the credits in all", () => {
    // Arrange
    renderSelect();

    // Act
    fireEvent.click(screen.getByRole("button", { name: /Semester: Fall 2026/ }));

    // Assert
    const list = screen.getByRole("listbox", { name: "Semester" });
    const group = (name) => within(list).getByRole("group", { name });
    expect(within(group("Upcoming")).getByRole("option", { name: /Spring 2027/ })).toHaveTextContent(
      "Spring 2027Planning2 saved, 6 credits",
    );
    expect(within(group("Current")).getByRole("option", { name: /Fall 2026/ })).toHaveAttribute("aria-selected", "true");
    expect(within(group("Current")).getByText("1 course, 3 credits")).toBeInTheDocument();
    const past = within(group("Past")).getAllByRole("option");
    expect(past.map((o) => o.textContent)).toEqual([
      "Fall 2025TakenTransfer6 credits · no term GPA",
      "Spring 2025Taken7 credits · GPA 4.00",
    ]);
    expect(within(list).getByText("Hearts show only on terms you have not taken.")).toBeInTheDocument();
    expect(within(list).getByText("13 credits earned in all")).toBeInTheDocument();
    expect(within(list).queryByText("Study abroad")).not.toBeInTheDocument();
  });

  test("with no past terms on file, the Past group offers Update past courses", () => {
    // Arrange
    render(
      <MemoryRouter>
        <SemesterSelect terms={termsFor([])} value="202630" onChange={vi.fn()} record={[]} planned={[]} />
      </MemoryRouter>,
    );

    // Act
    fireEvent.click(screen.getByRole("button", { name: /Semester/ }));

    // Assert
    const past = within(screen.getByRole("listbox")).getByRole("group", { name: "Past" });
    expect(within(past).getByText("No past terms on file.")).toBeInTheDocument();
    expect(within(past).getByRole("link", { name: "Update past courses" })).toHaveAttribute(
      "href",
      `/onboarding?step=transcript&return=${encodeURIComponent("/student/courses?term=202630&tab=schedule")}`,
    );
  });

  test("choosing a term hands its code on and closes the list", () => {
    // Arrange
    const onChange = vi.fn();
    renderSelect("202630", onChange);
    fireEvent.click(screen.getByRole("button", { name: /Semester/ }));

    // Act
    fireEvent.click(screen.getByRole("option", { name: /Spring 2025/ }));

    // Assert
    expect(onChange).toHaveBeenCalledWith("202510");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  test("Escape closes the list", () => {
    // Arrange
    renderSelect();
    fireEvent.click(screen.getByRole("button", { name: /Semester/ }));

    // Act
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });

    // Assert
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});

const renderHeader = (url, props = {}) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <CoursesHeader tab="catalogue" term={TERMS[1]} terms={TERMS} record={RECORD} planned={PLANNED} {...props} />
      <WhereAmI />
    </MemoryRouter>,
  );

describe("CoursesHeader", () => {
  test("heavy caps COURSES, the subtitle, two tabs and the semester dropdown; no Past courses tab", () => {
    // Arrange + Act
    renderHeader("/student/courses?term=202630&tab=catalogue");

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "COURSES." })).toBeInTheDocument();
    expect(screen.getByText("The catalogue, your schedule and your record in one place.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Catalogue" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "My schedule" })).toHaveAttribute(
      "href",
      "/student/courses?term=202630&tab=schedule",
    );
    expect(screen.queryByText("Past courses")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Semester: Fall 2026/ })).toBeInTheDocument();
  });

  test("choosing a semester sets ?term= and keeps the tab", () => {
    // Arrange
    renderHeader("/student/courses?term=202630&tab=schedule", { tab: "schedule" });
    fireEvent.click(screen.getByRole("button", { name: /Semester/ }));

    // Act
    fireEvent.click(screen.getByRole("option", { name: /Spring 2027/ }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent("/student/courses?term=202710&tab=schedule");
  });

  test("on a past term Catalogue is struck through, since the catalogue lists terms you can still take", () => {
    // Arrange + Act
    renderHeader("/student/courses?term=202510&tab=schedule", { tab: "schedule", term: TERMS[3] });

    // Assert
    expect(screen.queryByRole("link", { name: "Catalogue" })).not.toBeInTheDocument();
    expect(screen.getByText("Catalogue")).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("link", { name: "My schedule" })).toHaveAttribute("aria-current", "page");
  });
});
