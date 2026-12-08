import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { PlanColumn } from "./PlanColumn";
import { setWeeklyAction } from "@/services/studentService";

vi.mock("@/services/studentService", () => ({
  setWeeklyAction: vi.fn(),
  addWeeklyAction: vi.fn(),
  removeWeeklyAction: vi.fn(),
}));

const ACTIONS = [
  { key: "update-resume-headline", title: "Update resume headline", detail: "Swapped the word.", meta: "Done Nov 12", done: true },
  { key: "submit-4-more-applications", title: "Submit 4 more applications", detail: "You are at 14.", meta: "Due Fri", done: false },
  { key: "reply-to-anna", title: "Reply to Anna", detail: "She answered.", meta: "Due Mon", done: false },
];

const NOW = new Date(2026, 11, 7, 9, 0);

const renderPlan = (props = {}) => {
  const handlers = { onGoalChange: vi.fn(), onPickingChange: vi.fn() };
  render(
    <PlanColumn
      goal={{ role: "Investment Banker", company: "Goldman Sachs" }}
      roles={["Investment Banker", "Private Equity Analyst"]}
      fits={{ "Investment Banker": 87, "Private Equity Analyst": 79 }}
      companies={["Goldman Sachs", "Morgan Stanley"]}
      picking={null}
      actions={ACTIONS}
      graduation="May 2027"
      now={NOW}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
};

describe("PlanColumn", () => {
  beforeEach(() => {
    vi.mocked(setWeeklyAction).mockReset();
  });

  test("renders PLAN with the date and weeks to graduation as its meta, Your goal, then This week", () => {
    // Arrange, Act
    renderPlan();

    // Assert
    const column = screen.getByRole("region", { name: "PLAN" });
    expect(within(column).getByTestId("plan-meta")).toHaveTextContent("December 7 · 23 weeks to graduation");
    const goal = within(column).getByRole("heading", { name: "Your goal" });
    const week = within(column).getByRole("heading", { name: "This week" });
    expect(goal.compareDocumentPosition(week) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(column).getByText("1 of 3 done")).toBeInTheDocument();
  });

  test("without an expected graduation the meta is the date alone", () => {
    // Arrange, Act
    renderPlan({ graduation: null });

    // Assert
    expect(screen.getByTestId("plan-meta")).toHaveTextContent(/^December 7$/);
  });

  test("ticking an action in This week saves it and counts it done", async () => {
    // Arrange
    vi.mocked(setWeeklyAction).mockResolvedValue(ACTIONS.map((a, i) => (i === 1 ? { ...a, done: true } : a)));
    renderPlan();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Mark Submit 4 more applications done" }));

    // Assert
    await waitFor(() => expect(screen.getByText("2 of 3 done")).toBeInTheDocument());
    expect(setWeeklyAction).toHaveBeenCalledWith("submit-4-more-applications", true);
  });

  test("This week keeps Show all and Add an action", () => {
    // Arrange
    renderPlan();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Show all 3" }));

    // Assert
    expect(screen.getByRole("button", { name: "Show less" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Add an action/ })).toBeInTheDocument();
  });

  test("the target role in Your goal asks the page to open the role list", () => {
    // Arrange
    const { onPickingChange } = renderPlan();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Target role: Investment Banker. Change" }));

    // Assert
    expect(onPickingChange).toHaveBeenCalledWith("role");
  });
});
