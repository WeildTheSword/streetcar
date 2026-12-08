import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { ResumeView, displayDates } from "./ResumeView";

const RESUME = {
  header: { name: "Morgan Thibodaux", contactLine: "555.010.0100 · morgan@example.edu · New Orleans, LA" },
  sections: [
    {
      title: "Education",
      entries: [
        {
          mark: "TU",
          heading: "Tulane University",
          role: "Bachelor of Science in Finance",
          place: "New Orleans, LA",
          dates: "Expected May 2027",
          bullets: [{ lead: "GPA: 3.8", rest: "" }],
        },
      ],
    },
    {
      title: "Experience",
      entries: [
        {
          mark: "FF",
          heading: "Freeman Finance",
          role: "Analyst Intern",
          place: "",
          dates: "Jun 2026 – Aug 2026",
          bullets: [
            { lead: "Built a model", rest: " that cut review time." },
            { lead: "", rest: "Presented to the desk." },
          ],
        },
      ],
    },
  ],
};

describe("displayDates", () => {
  test("shows en and em dashes in a date range as the word to", () => {
    expect(displayDates("Jun 2026 – Aug 2026")).toBe("Jun 2026 to Aug 2026");
    expect(displayDates("2024—Present")).toBe("2024 to Present");
    expect(displayDates("Spring 2026")).toBe("Spring 2026");
    expect(displayDates(undefined)).toBe("");
  });
});

describe("ResumeView", () => {
  test("shows the header card, a black label per section and a card per entry, under the page's own heading", () => {
    // Act
    render(<ResumeView resume={RESUME} />);

    // Assert
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Morgan Thibodaux" })).toBeInTheDocument();
    expect(screen.getByText("555.010.0100 · morgan@example.edu · New Orleans, LA")).toBeInTheDocument();
    expect(screen.getByText("MT")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Education" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Experience" })).toBeInTheDocument();
    const school = screen.getByRole("heading", { level: 4, name: "Tulane University" }).closest("article");
    expect(within(school).getByText("New Orleans, LA")).toBeInTheDocument();
    expect(within(school).getByText("Expected May 2027")).toBeInTheDocument();
    const card = screen.getByRole("heading", { level: 4, name: "Freeman Finance" }).closest("article");
    expect(within(card).getByText("FF")).toBeInTheDocument();
    expect(within(card).getByText("Analyst Intern")).toBeInTheDocument();
    expect(within(card).getByText("Jun 2026 to Aug 2026")).toBeInTheDocument();
  });

  test("compact, as the Resume place's preview, draws the same resume smaller", () => {
    // Act
    render(<ResumeView resume={RESUME} compact />);

    // Assert
    const name = screen.getByRole("heading", { level: 2, name: "Morgan Thibodaux" });
    expect(name).toHaveClass("text-[26px]");
    expect(name).not.toHaveClass("text-[38px]");
    expect(screen.getByRole("heading", { level: 4, name: "Freeman Finance" })).toHaveClass("text-[14px]");
    expect(screen.getByText("Built a model").parentElement).toHaveTextContent("Built a model that cut review time.");
  });

  test("full size by default", () => {
    // Act
    render(<ResumeView resume={RESUME} />);

    // Assert
    expect(screen.getByRole("heading", { level: 2, name: "Morgan Thibodaux" })).toHaveClass("text-[38px]");
    expect(screen.getByRole("heading", { level: 4, name: "Freeman Finance" })).toHaveClass("text-[18px]");
  });

  test("bolds each bullet's lead and keeps the rest as written", () => {
    // Act
    render(<ResumeView resume={RESUME} />);

    // Assert
    const lead = screen.getByText("Built a model");
    expect(lead.tagName).toBe("B");
    expect(lead.parentElement).toHaveTextContent("Built a model that cut review time.");
    expect(screen.getByText("Presented to the desk.").tagName).not.toBe("B");
  });

  test("tints the mark by the section", () => {
    // Act
    render(<ResumeView resume={RESUME} />);

    // Assert
    expect(screen.getByText("TU")).toHaveStyle({ backgroundColor: "#d9ccf2" });
    expect(screen.getByText("FF")).toHaveStyle({ backgroundColor: "#bfddf3" });
  });

  test("an empty resume still shows the header", () => {
    // Act
    render(<ResumeView resume={{ header: { name: "Alex Rivera", contactLine: "" }, sections: [] }} />);

    // Assert
    expect(screen.getByRole("heading", { level: 2, name: "Alex Rivera" })).toBeInTheDocument();
  });
});
