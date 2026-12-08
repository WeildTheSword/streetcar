import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { GoalCard } from "./GoalCard";

const ROLES = ["Investment Banker", "Private Equity Analyst"];
const COMPANIES = ["Goldman Sachs", "Citi"];

const setup = (goal = { role: "Investment Banker", company: "Goldman Sachs" }) => {
  const onChange = vi.fn();
  render(<GoalCard goal={goal} roles={ROLES} companies={COMPANIES} onChange={onChange} error={null} />);
  return onChange;
};

describe("GoalCard", () => {
  test("shows the role in bold and the company as its logo, each with a Change link", () => {
    // Arrange
    setup();

    // Act
    const role = screen.getByText("Investment Banker");

    // Assert
    expect(screen.getByRole("heading", { name: "Your goal" })).toBeInTheDocument();
    expect(role).toHaveClass("font-bold");
    expect(screen.getByRole("img", { name: "Goldman Sachs logo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Target role: Investment Banker. Change" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Target company: Goldman Sachs. Change" })).toBeInTheDocument();
  });

  test("Change opens a list with a check on the current role, and choosing one saves and closes it", () => {
    // Arrange
    const onChange = setup();
    fireEvent.click(screen.getByRole("button", { name: "Target role: Investment Banker. Change" }));
    const sheet = screen.getByRole("dialog", { name: "Choose your target role" });
    expect(within(sheet).getByRole("button", { name: "Investment Banker" })).toHaveAttribute("aria-pressed", "true");
    expect(within(sheet).getByRole("button", { name: "Private Equity Analyst" })).toHaveAttribute("aria-pressed", "false");

    // Act
    fireEvent.click(within(sheet).getByRole("button", { name: "Private Equity Analyst" }));

    // Assert
    expect(onChange).toHaveBeenCalledWith({ role: "Private Equity Analyst" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("the company list shows logos where there are some, and Escape closes it without a change", () => {
    // Arrange
    const onChange = setup();
    fireEvent.click(screen.getByRole("button", { name: "Target company: Goldman Sachs. Change" }));
    const sheet = screen.getByRole("dialog", { name: "Choose your target company" });

    expect(within(sheet).getByRole("img", { name: "Goldman Sachs logo" })).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Citi" })).toBeInTheDocument();

    // Act
    fireEvent.keyDown(sheet, { key: "Escape" });

    // Assert
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("a saved choice the list no longer offers still shows as chosen", () => {
    // Arrange
    setup({ role: "Software Engineer", company: "Goldman Sachs" });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Target role: Software Engineer. Change" }));

    // Assert
    expect(screen.getByRole("button", { name: "Software Engineer" })).toHaveAttribute("aria-pressed", "true");
  });

  test("the role list ranks each role by its fit, with the percent beside it", () => {
    // Arrange
    render(
      <GoalCard
        goal={{ role: "Investment Banker", company: "Goldman Sachs" }}
        roles={ROLES}
        fits={{ "Investment Banker": 87, "Private Equity Analyst": 79 }}
        companies={COMPANIES}
        onChange={vi.fn()}
      />,
    );

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Target role: Investment Banker. Change" }));

    // Assert
    const sheet = screen.getByRole("dialog", { name: "Choose your target role" });
    expect(within(sheet).getByText("Pick one. Escape closes the list.")).not.toHaveClass("sr-only");
    expect(within(sheet).getByRole("button", { name: "Investment Banker, 87% fit" })).toHaveTextContent("87%");
    expect(within(sheet).getByRole("button", { name: "Private Equity Analyst, 79% fit" })).toHaveTextContent("79%");
  });

  test("a page can open the role list itself, as the hero's Change does", () => {
    // Arrange
    const onChange = vi.fn();
    const onPickingChange = vi.fn();
    render(
      <GoalCard
        goal={{ role: "Investment Banker", company: "Goldman Sachs" }}
        roles={ROLES}
        companies={COMPANIES}
        onChange={onChange}
        picking="role"
        onPickingChange={onPickingChange}
      />,
    );
    const sheet = screen.getByRole("dialog", { name: "Choose your target role" });

    // Act
    fireEvent.click(within(sheet).getByRole("button", { name: "Private Equity Analyst" }));

    // Assert
    expect(onChange).toHaveBeenCalledWith({ role: "Private Equity Analyst" });
    expect(onPickingChange).toHaveBeenCalledWith(null);
  });

  test("a failed save shows its message", () => {
    // Arrange
    render(<GoalCard goal={{ role: "A", company: "B" }} roles={[]} companies={[]} onChange={vi.fn()} error="Could not save that." />);

    // Act
    const alert = screen.getByRole("alert");

    // Assert
    expect(alert).toHaveTextContent("Could not save that.");
  });
});
