import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AcademicView } from "./AcademicView";
import { AuthContext } from "@/auth/authContext";
import { createSubmission, fetchSubmissions, updateSubmission } from "@/services/submissionService";

vi.mock("@/services/submissionService");
vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));

const RECORD = {
  id: 7,
  gpa: 3.5,
  completedCourses: "CMPS 1500",
  major: "Computer Science",
  careerGoal: "Data analyst",
  createdAt: "2026-09-28T12:00:00Z",
};

const renderView = (role = "STUDENT", onBack = () => {}) =>
  render(
    <AuthContext.Provider value={{ session: { role, displayName: "Ada Test", initials: "AT" } }}>
      <AcademicView onBack={onBack} />
    </AuthContext.Provider>,
  );

// The same queries the e2e specs make once /profiles lands in the panel.
const createForm = () => within(screen.getByRole("button", { name: "Save profile" }).closest("form"));
const editForm = () => within(screen.getByRole("group", { name: "Edit profile" }));

describe("AcademicView", () => {
  beforeEach(() => vi.resetAllMocks());

  test("renders the submissions list under the panel's Academic profile header", async () => {
    // Arrange
    fetchSubmissions.mockResolvedValue([RECORD]);

    // Act
    renderView();

    // Assert
    expect(await screen.findByText("Computer Science: Data analyst")).toBeInTheDocument();
    expect(screen.getByText("Academic profile.")).toBeInTheDocument();
    // Exactly one heading carries the name, so the e2e heading query stays unambiguous.
    expect(screen.getAllByRole("heading", { name: /academic profile/i })).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Academic Profile" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your Submitted Profiles" })).toBeInTheDocument();
  });

  test("a student creates a profile and sees the saved line and the new row", async () => {
    // Arrange
    fetchSubmissions.mockResolvedValue([]);
    createSubmission.mockResolvedValue({ ...RECORD, id: 8, major: "Math", careerGoal: "Actuary" });
    renderView();
    await screen.findByText("No profiles submitted yet.");

    // Act
    fireEvent.change(createForm().getByLabelText("GPA (0-4)"), { target: { value: "3.42" } });
    fireEvent.change(createForm().getByLabelText("Completed courses (or None)"), { target: { value: "None" } });
    fireEvent.change(createForm().getByLabelText("Major"), { target: { value: "Math" } });
    fireEvent.change(createForm().getByLabelText("Career goal"), { target: { value: "Actuary" } });
    fireEvent.click(createForm().getByRole("button", { name: "Save profile" }));

    // Assert
    expect(await screen.findByRole("status")).toHaveTextContent("Academic profile saved.");
    expect(screen.getByRole("listitem")).toHaveTextContent("Math: Actuary");
  });

  test("a student edits a profile and sees the change, with no Delete offered", async () => {
    // Arrange
    fetchSubmissions.mockResolvedValue([RECORD]);
    updateSubmission.mockResolvedValue({ ...RECORD, careerGoal: "Engineer", gpa: 3.71 });
    renderView("STUDENT");
    await screen.findByText("Computer Science: Data analyst");
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(editForm().getByLabelText("Career goal"), { target: { value: "Engineer" } });
    fireEvent.click(editForm().getByRole("button", { name: "Save changes" }));

    // Assert
    const updated = await screen.findByText("Computer Science: Engineer");
    expect(updated.closest("li")).toHaveTextContent("GPA: 3.71");
  });

  test("an advisor still gets Delete", async () => {
    // Arrange
    fetchSubmissions.mockResolvedValue([RECORD]);

    // Act
    renderView("ADVISOR");

    // Assert
    expect(await screen.findByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  test("the back arrow calls onBack", async () => {
    // Arrange
    fetchSubmissions.mockResolvedValue([]);
    const onBack = vi.fn();
    renderView("STUDENT", onBack);
    await screen.findByText("No profiles submitted yet.");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Your account" }));

    // Assert
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
