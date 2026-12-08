import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { TicketBack, TicketFront } from "./TicketCard";
import { PEEP_IDS } from "@/components/character/palette";

const ROWS = [
  { label: "Transcript", value: "10 credits · GPA 4.00" },
  { label: "Cohort", value: "Compared with past cohorts" },
  { label: "Alumni", value: "Compared with Tulane alumni paths" },
  { label: "Path", value: "Software Engineer · 81%" },
];

describe("TicketFront", () => {
  test("renders the Student ID card: the wordmark, STUDENT, the portrait, the name, the programme and every row", () => {
    // Arrange
    const character = { peepId: PEEP_IDS[0], skin: null, clothes: null };

    // Act
    render(<TicketFront name="Ada Test" program="Economics · May 2028" character={character} rows={ROWS} />);

    // Assert
    const card = screen.getByTestId("ticket-front");
    expect(within(card).getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
    expect(within(card).getByText("Student")).toBeInTheDocument();
    expect(within(card).getByTestId("character-figure")).toBeInTheDocument();
    expect(within(card).getByText("Ada Test")).toBeInTheDocument();
    expect(within(card).getByText("Economics · May 2028")).toBeInTheDocument();
    for (const row of ROWS) {
      expect(within(card).getByText(row.label)).toBeInTheDocument();
      expect(within(card).getByText(row.value)).toBeInTheDocument();
    }
  });

  test("with no character yet it shows the initials, and the character once it arrives", () => {
    // Arrange
    const { rerender } = render(<TicketFront name="Ada Test" program="Economics" character={null} rows={ROWS} />);
    expect(screen.getByText("AT")).toBeInTheDocument();

    // Act
    rerender(
      <TicketFront name="Ada Test" program="Economics" character={{ peepId: PEEP_IDS[1] }} rows={ROWS} />,
    );

    // Assert
    expect(screen.queryByText("AT")).not.toBeInTheDocument();
    expect(screen.getByTestId("character-figure")).toBeInTheDocument();
  });
});

describe("TicketBack", () => {
  test("renders the strongest path, who it is for, the ticket mark and the signals, the last one dark", () => {
    // Arrange
    const pills = ["10 credits", "GPA 4.00", "5 signals weighted"];

    // Act
    render(<TicketBack path="Software Engineer" who="Ada Test · Economics" pills={pills} />);

    // Assert
    const back = screen.getByTestId("ticket-back");
    expect(within(back).getByText("Strongest path")).toBeInTheDocument();
    expect(within(back).getByText("Software Engineer")).toBeInTheDocument();
    expect(within(back).getByText("Ada Test · Economics")).toBeInTheDocument();
    expect(within(back).getByTestId("ticket-mark").querySelector("svg")).toBeInTheDocument();
    const shown = within(within(back).getByRole("list", { name: "Signals" })).getAllByRole("listitem");
    expect(shown.map((pill) => pill.textContent)).toEqual(pills);
    expect(shown[2]).toHaveClass("bg-ink");
    expect(shown[0]).not.toHaveClass("bg-ink");
  });

  test("the ticket photo is placed by each drawing's own face crop, so the face sits across the middle", () => {
    // Arrange
    const place = (peepId) => {
      const { unmount } = render(<TicketFront name="Ada Test" program="Economics" character={{ peepId }} rows={ROWS} />);
      const spot = screen.getByTestId("ticket-photo-figure").getAttribute("style");
      unmount();
      return spot;
    };

    // Act
    const a = place("026");
    const b = place("020");

    // Assert
    expect(a).toContain("left: -39.66");
    expect(b).toContain("left: -41.33");
    expect(a).not.toEqual(b);
  });
});
