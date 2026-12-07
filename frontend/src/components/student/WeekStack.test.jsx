import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { addWeeklyAction, removeWeeklyAction, setWeeklyAction } from "@/services/studentService";
import { WeekStack } from "./WeekStack";

vi.mock("@/services/studentService", () => ({
  setWeeklyAction: vi.fn(),
  addWeeklyAction: vi.fn(),
  removeWeeklyAction: vi.fn(),
}));

const ACTIONS = [
  { key: "update-resume-headline", title: "Update resume headline", detail: "Swapped the word.", meta: "Done Nov 12", done: true },
  { key: "submit-4-more-applications", title: "Submit 4 more applications", detail: "You are at 14.", meta: "Due Fri", done: false },
  { key: "reply-to-sarah", title: "Reply to Sarah", detail: "She answered.", meta: "Due Mon", done: false },
  { key: "book-mock-interview", title: "Book mock interview", detail: "With Bill.", meta: "Due Tue", done: false },
];

describe("WeekStack", () => {
  beforeEach(() => {
    vi.mocked(setWeeklyAction).mockReset();
    vi.mocked(addWeeklyAction).mockReset();
    vi.mocked(removeWeeklyAction).mockReset();
  });

  test("shows the count done, the done item struck through with its date, and a Show all pill", () => {
    // Arrange
    render(<WeekStack actions={ACTIONS} />);

    // Act
    const done = screen.getByText("Update resume headline");

    // Assert
    expect(screen.getByRole("heading", { name: "This week" })).toBeInTheDocument();
    expect(screen.getByText("1 of 4 done")).toBeInTheDocument();
    expect(done).toHaveClass("line-through");
    expect(screen.getByText("Done Nov 12")).toBeInTheDocument();
    expect(screen.getByText("Submit 4 more applications")).not.toHaveClass("line-through");
    expect(screen.getByRole("button", { name: "Show all 4" })).toHaveAttribute("aria-expanded", "false");
  });

  test("Show all opens the full list and Show less folds it back into the stack", () => {
    // Arrange
    render(<WeekStack actions={ACTIONS} />);
    const stack = screen.getByTestId("week-stack-cards");
    expect(stack).toHaveAttribute("data-open", "false");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Show all 4" }));

    // Assert
    expect(stack).toHaveAttribute("data-open", "true");
    const less = screen.getByRole("button", { name: "Show less" });
    expect(less).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(less);
    expect(stack).toHaveAttribute("data-open", "false");
    expect(screen.getByRole("button", { name: "Show all 4" })).toBeInTheDocument();
  });

  test("a single action has no toggle", () => {
    // Arrange
    render(<WeekStack actions={[ACTIONS[1]]} />);

    // Act
    const toggle = screen.queryByRole("button", { name: /Show/ });

    // Assert
    expect(toggle).not.toBeInTheDocument();
  });

  test("ticking the front card marks it done at once, saves it, and takes the server's list", async () => {
    // Arrange
    const saved = ACTIONS.map((a, i) => (i === 1 ? { ...a, done: true, meta: "Done Dec 7" } : a));
    vi.mocked(setWeeklyAction).mockResolvedValue(saved);
    render(<WeekStack actions={ACTIONS} />);
    const check = screen.getByRole("button", { name: "Mark Submit 4 more applications done" });
    expect(check).toHaveAttribute("aria-pressed", "false");

    // Act
    fireEvent.click(check);

    // Assert
    expect(screen.getByText("2 of 4 done")).toBeInTheDocument();
    expect(setWeeklyAction).toHaveBeenCalledWith("submit-4-more-applications", true);
    expect(await screen.findByText("Done Dec 7")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark Submit 4 more applications not done" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("a done action can be unticked from the expanded list", async () => {
    // Arrange
    vi.mocked(setWeeklyAction).mockResolvedValue(ACTIONS.map((a, i) => (i === 0 ? { ...a, done: false, meta: "" } : a)));
    render(<WeekStack actions={ACTIONS} />);
    fireEvent.click(screen.getByRole("button", { name: "Show all 4" }));

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Mark Update resume headline not done" }));

    // Assert
    expect(screen.getByText("0 of 4 done")).toBeInTheDocument();
    expect(setWeeklyAction).toHaveBeenCalledWith("update-resume-headline", false);
    await waitFor(() => expect(screen.queryByText("Done Nov 12")).not.toBeInTheDocument());
  });

  test("a failed save puts the check back and says so", async () => {
    // Arrange
    vi.mocked(setWeeklyAction).mockRejectedValue(new Error("Could not save that. Please try again."));
    render(<WeekStack actions={ACTIONS} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Mark Submit 4 more applications done" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save that. Please try again.");
    expect(screen.getByText("1 of 4 done")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark Submit 4 more applications done" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  test("Add an action opens a form, saves the new action and counts it", async () => {
    // Arrange
    const mine = { key: "c-7", title: "Call the career center", detail: "Ask about Superday", meta: "Due Fri", done: false };
    vi.mocked(addWeeklyAction).mockResolvedValue([...ACTIONS, mine]);
    render(<WeekStack actions={ACTIONS} />);
    fireEvent.click(screen.getByRole("button", { name: "Add an action" }));

    // Act
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Call the career center" } });
    fireEvent.change(screen.getByLabelText("Details"), { target: { value: "Ask about Superday" } });
    fireEvent.change(screen.getByLabelText("Due"), { target: { value: "Fri" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByText("1 of 5 done")).toBeInTheDocument();
    expect(addWeeklyAction).toHaveBeenCalledWith({ title: "Call the career center", detail: "Ask about Superday", due: "Fri" });
    expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Call the career center" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove Reply to Sarah" })).not.toBeInTheDocument();
  });

  test("Cancel closes the form, and a refused save shows one error line and keeps the form", async () => {
    // Arrange
    vi.mocked(addWeeklyAction).mockRejectedValue(new Error("Give the action a title."));
    render(<WeekStack actions={ACTIONS} />);
    fireEvent.click(screen.getByRole("button", { name: "Add an action" }));

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Give the action a title.");
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();
  });

  test("Remove takes a custom action out of the list", async () => {
    // Arrange
    const mine = { key: "c-7", title: "Call the career center", detail: "", meta: "Due Fri", done: false };
    vi.mocked(removeWeeklyAction).mockResolvedValue(ACTIONS);
    render(<WeekStack actions={[...ACTIONS, mine]} />);
    fireEvent.click(screen.getByRole("button", { name: "Show all 5" }));

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Remove Call the career center" }));

    // Assert
    expect(removeWeeklyAction).toHaveBeenCalledWith("c-7");
    await waitFor(() => expect(screen.queryByText("Call the career center")).not.toBeInTheDocument());
    expect(screen.getByText("1 of 4 done")).toBeInTheDocument();
  });
});
