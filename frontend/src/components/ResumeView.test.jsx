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
  test("shows the header, a pill per section and a card per entry", () => {
    // Act
    render(<ResumeView resume={RESUME} />);

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "Morgan Thibodaux" })).toBeInTheDocument();
    expect(screen.getByText(/morgan@example.edu/)).toBeInTheDocument();
    expect(screen.getByText("MT")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Education" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Experience" })).toBeInTheDocument();
    const card = screen.getByRole("heading", { level: 3, name: "Freeman Finance" }).closest("article");
    expect(within(card).getByText("FF")).toBeInTheDocument();
    expect(within(card).getByText("Analyst Intern")).toBeInTheDocument();
    expect(within(card).getByText("Jun 2026 to Aug 2026")).toBeInTheDocument();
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
    expect(screen.getByRole("heading", { level: 1, name: "Alex Rivera" })).toBeInTheDocument();
  });
});
