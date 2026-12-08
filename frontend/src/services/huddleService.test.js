import { afterEach, describe, expect, test, vi } from "vitest";

// setupTests.js swaps this module for a stub on every page's behalf; these tests need the real one.
const { finishAppointment, startHuddle } = await vi.importActual("./huddleService");

const respond = (status, body) =>
  vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => (body === undefined ? Promise.reject(new Error("no body")) : Promise.resolve(body)),
  });

const sent = (fetchMock) => {
  const [url, init] = fetchMock.mock.calls[0];
  return { path: new URL(url).pathname, method: init.method, body: init.body && JSON.parse(init.body) };
};

afterEach(() => vi.unstubAllGlobals());

describe("startHuddle", () => {
  test("posts the person to /advisor/huddles and resolves the huddle", async () => {
    // Arrange
    const huddle = { appointmentId: 41, you: { joined: true }, with: { name: "Chris Boudreaux" } };
    const fetchMock = respond(201, huddle);
    vi.stubGlobal("fetch", fetchMock);

    // Act
    const result = await startHuddle(7);

    // Assert
    expect(sent(fetchMock)).toEqual({ path: "/advisor/huddles", method: "POST", body: { userId: 7 } });
    expect(result).toEqual(huddle);
  });

  test("rejects with the server's status and message when a session is already under way", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(409, { message: "Finish the session under way first." }));

    // Act
    const failure = startHuddle(7);

    // Assert
    await expect(failure).rejects.toMatchObject({
      status: 409,
      body: { message: "Finish the session under way first." },
    });
  });
});

describe("finishAppointment", () => {
  test("posts the tags, notes and next time to the session's finish path and resolves both entries", async () => {
    // Arrange
    const answer = { finished: { id: 9, notes: "Walked the LBO model twice." }, next: { id: 10 } };
    const fetchMock = respond(200, answer);
    vi.stubGlobal("fetch", fetchMock);

    // Act
    const result = await finishAppointment(9, {
      tags: "LBO drill",
      notes: "Walked the LBO model twice.",
      nextStartsAt: "2026-12-14T17:30:00.000Z",
      nextTags: "Mock technical screen",
    });

    // Assert
    expect(sent(fetchMock)).toEqual({
      path: "/advisor/appointments/9/finish",
      method: "POST",
      body: {
        tags: "LBO drill",
        notes: "Walked the LBO model twice.",
        nextStartsAt: "2026-12-14T17:30:00.000Z",
        nextTags: "Mock technical screen",
      },
    });
    expect(result).toEqual(answer);
  });

  test("sends null for a missing note, next time or next tags", async () => {
    // Arrange
    const fetchMock = respond(200, { finished: { id: 9 }, next: null });
    vi.stubGlobal("fetch", fetchMock);

    // Act
    await finishAppointment(9, { tags: "First session" });

    // Assert
    expect(sent(fetchMock).body).toEqual({ tags: "First session", notes: null, nextStartsAt: null, nextTags: null });
  });
});
