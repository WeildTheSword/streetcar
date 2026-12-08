import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { HeroSection } from "./HeroSection";
import { AccountPanelProvider } from "@/components/account/AccountPanelContext";
import { FALLBACK_STUDENT } from "@/data/fallback";

function WhereAmI() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

const renderHero = (props = {}) => {
  const onChangeGoal = vi.fn();
  render(
    <MemoryRouter initialEntries={["/student"]}>
      <Routes>
        <Route
          path="*"
          element={
            <AccountPanelProvider>
              <HeroSection
                firstName="Michael"
                percent={87}
                role="Investment Banker"
                company="Goldman Sachs"
                portal={FALLBACK_STUDENT}
                onChangeGoal={onChangeGoal}
                now={new Date(2026, 11, 7, 9, 14)}
                {...props}
              />
              <WhereAmI />
            </AccountPanelProvider>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
  return { onChangeGoal };
};

describe("HeroSection", () => {
  test("renders the greeting, the fit line, the goal line, the three actions and the roles deck", () => {
    // Arrange, Act
    renderHero();

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "MORNING, MICHAEL." })).toBeInTheDocument();
    expect(screen.getByTestId("fit-line")).toHaveTextContent("YOU ARE AN 87% FIT FOR INVESTMENT BANKER.");
    const goal = screen.getByTestId("goal-line");
    expect(goal).toHaveTextContent("Goal");
    expect(goal).toHaveTextContent("Investment Banker at Goldman Sachs");
    expect(within(goal).getByRole("button", { name: "Change" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Plan Spring 2027" })).toHaveAttribute(
      "href",
      "/student/courses?term=202710&tab=catalogue",
    );
    expect(screen.getByRole("link", { name: "Find alumni" })).toHaveAttribute("href", "/messages/alumni");
    expect(screen.getByRole("button", { name: "Why 87%" })).toBeInTheDocument();
    expect(screen.getByText("Roles by current fit")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Career paths" })).toBeInTheDocument();
    expect(screen.getByTestId("skyline")).toHaveAttribute("aria-hidden", "true");
  });

  test("Change on the goal line opens the goal dialog the page holds", () => {
    // Arrange
    const { onChangeGoal } = renderHero();

    // Act
    fireEvent.click(within(screen.getByTestId("goal-line")).getByRole("button", { name: "Change" }));

    // Assert
    expect(onChangeGoal).toHaveBeenCalledTimes(1);
  });

  test("Why with the real percent opens the account panel on Your record", () => {
    // Arrange
    renderHero({ percent: 79, role: "Private Equity Analyst" });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Why 79%" }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent("/student?panel=record");
  });

  test("Plan Spring 2027 opens Courses on the planning term's catalogue, and Find alumni opens Messages, Alumni", () => {
    // Arrange
    renderHero();

    // Act
    fireEvent.click(screen.getByRole("link", { name: "Plan Spring 2027" }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent("/student/courses?term=202710&tab=catalogue");
    fireEvent.click(screen.getByRole("link", { name: "Find alumni" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/messages/alumni");
  });

  test("without a target company the goal line names the role alone", () => {
    // Arrange, Act
    renderHero({ company: null });

    // Assert
    expect(screen.getByTestId("goal-line")).toHaveTextContent("GoalInvestment BankerChange");
  });
});
