import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { RecordView } from "./RecordView";
import { AuthContext } from "@/auth/authContext";
import { fetchStudent } from "@/services/api";
import { fetchCompletedCourses, fetchGoal, fetchOnboarding } from "@/services/studentService";
import { FALLBACK_STUDENT } from "@/data/fallback";
import { pathFor } from "@/lib/paths";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/services/api");
vi.mock("@/services/studentService");
vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));

const ANSWERS = { major: "Economics", expectedGraduation: "May 2028", careerGoal: "Private Equity", focus: "Old answer" };
const COURSES = [
  { code: "ACCN 2010", title: "Financial Accounting", term: "Fall 2023", grade: "A", credits: 3, status: "COMPLETED" },
  { code: "CMPS 1500", title: "Intro to Computer Science", term: "Fall 2023", grade: "A", credits: 4, status: "COMPLETED" },
];

/* the student's own saved goal, one of the paths next to the fixture's target */
const GOAL = "Private Equity Analyst";
const goalCard = () => pathFor(FALLBACK_STUDENT, GOAL);

const renderView = (onBack = () => {}) =>
  render(
    <AuthContext.Provider
      value={{ session: { role: "STUDENT", profileId: "morgan-thibodaux", displayName: "Ada Test", initials: "AT" } }}
    >
      <MemoryRouter>
        <RecordView onBack={onBack} />
      </MemoryRouter>
    </AuthContext.Provider>,
  );

describe("RecordView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchStudent.mockResolvedValue(FALLBACK_STUDENT);
    fetchOnboarding.mockResolvedValue(ANSWERS);
    fetchCompletedCourses.mockResolvedValue(COURSES);
    fetchGoal.mockResolvedValue({ targetRole: GOAL, targetCompany: null });
  });

  test("shows the ticket card with the student's major, graduation, GPA and their own goal's fit, and no four tiles", async () => {
    // Arrange: the student, their answers and their courses are fetched

    // Act
    renderView();

    // Assert
    const card = await screen.findByTestId("ticket-front");
    expect(fetchStudent).toHaveBeenCalledWith("morgan-thibodaux");
    expect(screen.getByText("Your record.")).toBeInTheDocument();
    expect(within(card).getByText("Ada Test")).toBeInTheDocument();
    expect(within(card).getByText("Economics · May 2028")).toBeInTheDocument();
    expect(within(card).queryByText(new RegExp(FALLBACK_STUDENT.year))).not.toBeInTheDocument();
    expect(within(card).getByText("7 credits · GPA 4.00")).toBeInTheDocument();
    expect(within(card).getByText(`${GOAL} · ${goalCard().percent}%`)).toBeInTheDocument();
    expect(screen.getByText("Your ticket")).toBeInTheDocument();
    // the four tiles are gone
    expect(screen.queryByText("Major")).not.toBeInTheDocument();
    expect(screen.queryByText("Match")).not.toBeInTheDocument();
  });

  test("keeps sample figures off the student's ticket: no cohort, alumni or ticket number", async () => {
    // Arrange: as above

    // Act
    renderView();

    // Assert
    const card = await screen.findByTestId("ticket-front");
    expect(within(card).getAllByRole("term").map((row) => row.textContent)).toEqual(["Transcript", "Path"]);
    expect(screen.queryByText("Cohort")).not.toBeInTheDocument();
    expect(screen.queryByText("Alumni")).not.toBeInTheDocument();
    expect(screen.queryByText(/Freeman '24/)).not.toBeInTheDocument();
    expect(screen.queryByText(/1,204 alumni/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No\. 0003/)).not.toBeInTheDocument();
  });

  test("names the student's own path, its fit as My Path shows it and that card's basis, never the sample target", async () => {
    // Arrange: as above

    // Act
    renderView();

    // Assert
    expect(await screen.findByText(`Your path: ${GOAL}, ${goalCard().percent}%`)).toBeInTheDocument();
    expect(screen.getByText(goalCard().body)).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(FALLBACK_STUDENT.targetRole))).not.toBeInTheDocument();
    expect(screen.queryByText(FALLBACK_STUDENT.matchBasis)).not.toBeInTheDocument();
  });

  test("with no goal saved it says so rather than showing the sample path", async () => {
    // Arrange
    fetchGoal.mockResolvedValue(null);

    // Act
    renderView();

    // Assert
    const card = await screen.findByTestId("ticket-front");
    expect(within(card).getByText("Not chosen yet")).toBeInTheDocument();
    expect(screen.getByText("You have not chosen a path yet. Pick one on My Path.")).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(FALLBACK_STUDENT.targetRole))).not.toBeInTheDocument();
    expect(screen.queryByText(new RegExp(`${FALLBACK_STUDENT.matchPercent}%`))).not.toBeInTheDocument();
    expect(screen.queryByText(FALLBACK_STUDENT.matchBasis)).not.toBeInTheDocument();
  });

  test("with no graded course yet the transcript shows no GPA", async () => {
    // Arrange
    fetchCompletedCourses.mockResolvedValue([]);

    // Act
    renderView();

    // Assert
    const card = await screen.findByTestId("ticket-front");
    expect(within(card).getByText("No graded courses yet")).toBeInTheDocument();
    expect(within(card).queryByText(/GPA/)).not.toBeInTheDocument();
  });

  test("lists the onboarding answers, and Edit leads back to onboarding", async () => {
    // Arrange: as above

    // Act
    renderView();

    // Assert
    const answers = await screen.findByRole("region", { name: "Your onboarding answers" });
    expect(within(answers).getByText("Major / program")).toBeInTheDocument();
    expect(within(answers).getByText("Economics")).toBeInTheDocument();
    expect(within(answers).getByText("Expected graduation")).toBeInTheDocument();
    expect(within(answers).getByText("May 2028")).toBeInTheDocument();
    expect(within(answers).getByText("Where do you want to end up?")).toBeInTheDocument();
    expect(within(answers).getByText("Private Equity")).toBeInTheDocument();
    expect(within(answers).queryByText("Old answer")).not.toBeInTheDocument();
    expect(within(answers).getByRole("link", { name: "Edit your onboarding answers" })).toHaveAttribute(
      "href",
      "/onboarding",
    );
  });

  test("with no answers saved and the courses unreadable the card shows no sample major, year or GPA and says so", async () => {
    // Arrange
    fetchOnboarding.mockResolvedValue(null);
    fetchCompletedCourses.mockRejectedValue(new Error("offline"));

    // Act
    renderView();

    // Assert
    const card = await screen.findByTestId("ticket-front");
    expect(within(card).getByText("Could not load your courses")).toBeInTheDocument();
    expect(within(card).queryByText(/GPA/)).not.toBeInTheDocument();
    expect(within(card).queryByText(new RegExp(FALLBACK_STUDENT.year))).not.toBeInTheDocument();
    expect(screen.queryByText(FALLBACK_STUDENT.major, { exact: false })).not.toBeInTheDocument();
    expect(screen.getByText("No answers saved yet.")).toBeInTheDocument();
  });

  test("leaves the transcript table out", async () => {
    // Arrange: as above

    // Act
    renderView();
    await screen.findByTestId("ticket-front");

    // Assert
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText("ACCN 2010")).not.toBeInTheDocument();
    expect(screen.queryByText("Financial Accounting")).not.toBeInTheDocument();
  });

  test("Reprint your ticket reruns onboarding, as Retake did", async () => {
    // Arrange: as above

    // Act
    renderView();
    await screen.findByTestId("ticket-front");

    // Assert
    expect(screen.getByRole("link", { name: "Reprint your ticket" })).toHaveAttribute("href", "/onboarding");
    expect(screen.getByText("Runs onboarding again: profile, transcript, scan.")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/fingerprint/i);
  });

  test("the back arrow calls onBack", async () => {
    // Arrange
    const onBack = vi.fn();
    renderView(onBack);
    await screen.findByTestId("ticket-front");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Your account" }));

    // Assert
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
