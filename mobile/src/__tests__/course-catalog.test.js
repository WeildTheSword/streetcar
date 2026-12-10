import { fetchTermCatalog } from "../lib/courseCatalog";
import { CURRENT_TERM, PLANNING_TERM } from "../lib/terms";
import { json, mockApi } from "../testing/renderApp";

const FALL = [{ code: "FINE 4110", title: "Investments in Equities", sections: [] }];
const SPRING = [{ code: "FINE 4170", title: "Derivatives", sections: [] }];
const PAST = { code: "202510", name: "Spring 2025", kind: "past" };

describe("fetchTermCatalog", () => {
  test("a term with nothing published shows Fall 2026 in its place, and says so", async () => {
    // Arrange
    mockApi({
      "GET /catalog?q=fine&limit=50&term=202710": json([]),
      "GET /catalog?q=&limit=1&term=202710": json([]),
      "GET /catalog?q=fine&limit=50&term=202630": json(FALL),
    });

    // Act
    const result = await fetchTermCatalog(PLANNING_TERM, "fine");

    // Assert
    expect(result).toEqual({ courses: FALL, shown: CURRENT_TERM });
  });

  test("a term with courses shows its own", async () => {
    // Arrange
    mockApi({ "GET /catalog?q=&limit=50&term=202710": json(SPRING) });

    // Act
    const result = await fetchTermCatalog(PLANNING_TERM);

    // Assert
    expect(result).toEqual({ courses: SPRING, shown: PLANNING_TERM });
  });

  test("a search that matches nothing in a published term stays on that term", async () => {
    // Arrange
    mockApi({
      "GET /catalog?q=zzz&limit=50&term=202710": json([]),
      "GET /catalog?q=&limit=1&term=202710": json(SPRING),
    });

    // Act
    const result = await fetchTermCatalog(PLANNING_TERM, "zzz");

    // Assert
    expect(result).toEqual({ courses: [], shown: PLANNING_TERM });
  });

  test("the current term is never swapped, even when it lists nothing", async () => {
    // Arrange
    const fetchMock = mockApi({ "GET /catalog?q=zzz&limit=50&term=202630": json([]) });

    // Act
    const result = await fetchTermCatalog(CURRENT_TERM, "zzz");

    // Assert
    expect(result).toEqual({ courses: [], shown: CURRENT_TERM });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("an empty past term with no query falls back without a second probe", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /catalog?q=&limit=50&term=202510": json([]),
      "GET /catalog?q=&limit=50&term=202630": json(FALL),
    });

    // Act
    const result = await fetchTermCatalog(PAST);

    // Assert
    expect(result).toEqual({ courses: FALL, shown: CURRENT_TERM });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
