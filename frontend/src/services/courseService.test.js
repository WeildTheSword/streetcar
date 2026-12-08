import { afterEach, describe, expect, test, vi } from "vitest";
import { fetchCatalog, fetchTermCatalog } from "./courseService";
import { CURRENT_TERM, PLANNING_TERM } from "@/lib/terms";

const FALL = [{ code: "FINE 4110", sections: [] }];
const SPRING = [{ code: "FINE 4170", sections: [] }];

/* GET /catalog answering per term (Task 12: an unknown term answers 200 with []), recording each address asked */
function catalogue(byTerm) {
  const asked = [];
  const fetchMock = vi.fn((url) => {
    const query = new URL(url).searchParams;
    asked.push({ term: query.get("term"), q: query.get("q"), limit: query.get("limit") });
    const list = byTerm[query.get("term")] ?? [];
    const found = query.get("q") ? list.filter((c) => c.code.toLowerCase().includes(query.get("q"))) : list;
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(found.slice(0, Number(query.get("limit")))) });
  });
  vi.stubGlobal("fetch", fetchMock);
  return asked;
}

afterEach(() => vi.unstubAllGlobals());

describe("courseService", () => {
  test("fetchCatalog asks for the term it is given", async () => {
    // Arrange
    const asked = catalogue({ 202710: SPRING });

    // Act
    const courses = await fetchCatalog("", 50, "202710");

    // Assert
    expect(courses).toEqual(SPRING);
    expect(asked).toEqual([{ term: "202710", q: "", limit: "50" }]);
  });

  test("fetchCatalog with no term leaves the term to the server", async () => {
    // Arrange
    const asked = catalogue({});

    // Act
    await fetchCatalog("fine", 10);

    // Assert
    expect(asked).toEqual([{ term: null, q: "fine", limit: "10" }]);
  });

  test("fetchTermCatalog shows the term itself when it has courses", async () => {
    // Arrange
    catalogue({ 202710: SPRING, 202630: FALL });

    // Act
    const result = await fetchTermCatalog(PLANNING_TERM, "", 50);

    // Assert
    expect(result).toEqual({ courses: SPRING, shown: PLANNING_TERM });
  });

  test("fetchTermCatalog falls back to Fall 2026 while Spring 2027 is not in", async () => {
    // Arrange
    catalogue({ 202630: FALL });

    // Act
    const result = await fetchTermCatalog(PLANNING_TERM, "", 50);

    // Assert
    expect(result).toEqual({ courses: FALL, shown: CURRENT_TERM });
  });

  test("a search with no match in a term that has courses does not fall back", async () => {
    // Arrange
    const asked = catalogue({ 202710: SPRING, 202630: FALL });

    // Act
    const result = await fetchTermCatalog(PLANNING_TERM, "zzz", 50);

    // Assert
    expect(result).toEqual({ courses: [], shown: PLANNING_TERM });
    expect(asked.map((a) => a.term)).toEqual(["202710", "202710"]);
  });

  test("a search in a term with nothing in searches Fall 2026 instead", async () => {
    // Arrange
    catalogue({ 202630: FALL });

    // Act
    const result = await fetchTermCatalog(PLANNING_TERM, "fine", 50);

    // Assert
    expect(result).toEqual({ courses: FALL, shown: CURRENT_TERM });
  });

  test("the current term never falls back", async () => {
    // Arrange
    const asked = catalogue({});

    // Act
    const result = await fetchTermCatalog(CURRENT_TERM, "", 50);

    // Assert
    expect(result).toEqual({ courses: [], shown: CURRENT_TERM });
    expect(asked).toHaveLength(1);
  });
});
