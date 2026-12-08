import { describe, expect, test } from "vitest";
import { dealPaths, firmsByLikelihood, firmWhy, fitFor, pathFor, retitleTarget } from "@/lib/paths";

const portal = {
  targetRole: "Investment Banker",
  matchPercent: 87,
  matchBasis: "Your 4.00 put you where Freeman's IB hires were.",
  matchSource: "From Freeman's '24 placements",
  adjacentPaths: [
    { title: "M&A Consultant", fitPercent: 71 },
    { title: "Private Equity Analyst", fitPercent: 79 },
  ],
  firms: [
    { name: "Stifel", subtitle: "IB Analyst · Freeman pipeline school" },
    { name: "Goldman Sachs", subtitle: "IB Summer Analyst · 5 Freeman alumni" },
    { name: "Morgan Stanley", subtitle: "M&A Analyst · 3 Freeman alumni" },
  ],
};

describe("firmsByLikelihood", () => {
  test("puts the firm with the most Freeman alumni first and leaves the input alone", () => {
    // Arrange
    const firms = portal.firms;

    // Act
    const sorted = firmsByLikelihood(firms);

    // Assert
    expect(sorted.map((f) => f.name)).toEqual(["Goldman Sachs", "Morgan Stanley", "Stifel"]);
    expect(firms[0].name).toBe("Stifel");
  });

  test("takes no firms", () => {
    // Arrange, Act, Assert
    expect(firmsByLikelihood()).toEqual([]);
  });
});

describe("firmWhy", () => {
  test("names the alumni, or the pipeline when there are none", () => {
    // Arrange, Act, Assert
    expect(firmWhy(portal.firms[1])).toBe("5 Freeman alumni");
    expect(firmWhy(portal.firms[0])).toBe("Freeman pipeline");
  });
});

describe("dealPaths", () => {
  test("deals the target and the adjacent paths, best fit first", () => {
    // Arrange, Act
    const cards = dealPaths(portal);

    // Assert
    expect(cards.map((c) => [c.title, c.percent, c.target])).toEqual([
      ["Investment Banker", 87, true],
      ["Private Equity Analyst", 79, false],
      ["M&A Consultant", 71, false],
    ]);
  });

  test("the target card carries its basis, source and firms by likelihood", () => {
    // Arrange, Act
    const [target] = dealPaths(portal);

    // Assert
    expect(target.body).toBe(portal.matchBasis);
    expect(target.source).toBe(portal.matchSource);
    expect(target.firms.map((f) => f.name)[0]).toBe("Goldman Sachs");
  });

  test("an adjacent card says how many points it sits from the target", () => {
    // Arrange, Act
    const cards = dealPaths(portal);

    // Assert
    expect(cards[1].body).toBe(
      "8 points from your target role. The skills overlap, so the work you do for one counts toward the other.",
    );
    expect(cards[1].firms).toBeUndefined();
  });

  test("a better adjacent path takes the first place", () => {
    // Arrange
    const better = { ...portal, adjacentPaths: [{ title: "Hedge Fund Research", fitPercent: 90 }] };

    // Act
    const cards = dealPaths(better);

    // Assert
    expect(cards.map((c) => c.title)).toEqual(["Hedge Fund Research", "Investment Banker"]);
  });
});

describe("retitleTarget", () => {
  test("leaves the cards alone when the chosen role is one of them", () => {
    // Arrange
    const cards = dealPaths(portal);

    // Act
    const out = retitleTarget(cards, "M&A Consultant");

    // Assert
    expect(out).toBe(cards);
  });

  test("retitles the target card when the chosen role is not dealt", () => {
    // Arrange
    const cards = dealPaths(portal);

    // Act
    const out = retitleTarget(cards, "Software Engineer");

    // Assert
    expect(out.map((c) => c.title)).toEqual(["Software Engineer", "Private Equity Analyst", "M&A Consultant"]);
    expect(out[0].percent).toBe(87);
  });

  test("keeps the cards when no role is chosen", () => {
    // Arrange
    const cards = dealPaths(portal);

    // Act, Assert
    expect(retitleTarget(cards, "")).toBe(cards);
  });
});

describe("pathFor and fitFor", () => {
  test("a goal the deck deals gets that card, its fit and its body", () => {
    // Arrange
    const role = "Private Equity Analyst";

    // Act
    const card = pathFor(portal, role);

    // Assert
    expect(card.title).toBe(role);
    expect(card.percent).toBe(79);
    expect(card.body).toBe("8 points from your target role. The skills overlap, so the work you do for one counts toward the other.");
    expect(fitFor(portal, role)).toBe(79);
  });

  test("a goal the deck does not deal takes the target card under its own name", () => {
    // Arrange
    const role = "Management Consulting";

    // Act
    const card = pathFor(portal, role);

    // Assert
    expect(card.title).toBe(role);
    expect(card.percent).toBe(87);
    expect(fitFor(portal, role)).toBe(87);
  });
});
