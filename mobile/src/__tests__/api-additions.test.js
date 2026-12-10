import { api } from "../lib/api";
import { bodiesSent, json, mockApi } from "../testing/renderApp";

const requested = (fetchMock) => fetchMock.mock.calls.map(([url, init]) => `${init.method} ${url.replace("http://api.test", "")}`);

describe("the API calls the redesign adds", () => {
  test("the catalogue asks for a term only when one is given", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /catalog?q=fine&limit=50&term=202710": json([]),
      "GET /catalog?q=fine&limit=50": json([]),
    });

    // Act
    await api.catalog("fine", 50, "202710");
    await api.catalog("fine", 50);

    // Assert
    expect(requested(fetchMock)).toEqual(["GET /catalog?q=fine&limit=50&term=202710", "GET /catalog?q=fine&limit=50"]);
  });

  test("Start huddle posts the person's id to /advisor/huddles", async () => {
    // Arrange
    const fetchMock = mockApi({ "POST /advisor/huddles": json({ appointmentId: 9 }, 201) });

    // Act
    const huddle = await api.startHuddle(7);

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/advisor/huddles")).toEqual([{ userId: 7 }]);
    expect(huddle).toEqual({ appointmentId: 9 });
  });

  test("Finish posts the tags with nulls for what was not given", async () => {
    // Arrange
    const fetchMock = mockApi({
      "POST /advisor/appointments/3/finish": json({ finished: { id: 3 }, next: null }),
    });

    // Act
    await api.finishAppointment(3, { tags: "A,B" });

    // Assert
    const [init] = fetchMock.mock.calls.map(([, sent]) => sent);
    expect(init.body).toBe('{"tags":"A,B","notes":null,"nextStartsAt":null,"nextTags":null}');
  });

  test("Finish sends the notes and the next session when given", async () => {
    // Arrange
    const fetchMock = mockApi({
      "POST /advisor/appointments/4/finish": json({ finished: { id: 4 }, next: { id: 5 } }),
    });
    const next = "2026-12-14T17:30:00.000Z";

    // Act
    const result = await api.finishAppointment(4, { tags: "Resume", notes: "Went well.", nextStartsAt: next, nextTags: "Interview" });

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/advisor/appointments/4/finish")).toEqual([
      { tags: "Resume", notes: "Went well.", nextStartsAt: next, nextTags: "Interview" },
    ]);
    expect(result.next).toEqual({ id: 5 });
  });
});
