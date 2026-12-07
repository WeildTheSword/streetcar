import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  API_URL,
  HttpError,
  NetworkError,
  REQUEST_TIMEOUT_MS,
  WAKE_BUDGET_MS,
  onUnauthorized,
  request,
  setAuthToken,
  setWakeBudget,
} from "./httpClient";
import { getConnectionStatus, resetConnectionStatus } from "./connectionStatus";

const respond = (status, body) =>
  vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => (body === undefined ? Promise.reject(new Error("no body")) : Promise.resolve(body)),
  });

describe("httpClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAuthToken(null);
  });

  test("a 401 tells the listener and still rejects", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(401, { message: "Please sign in." }));
    const listener = vi.fn();
    const stop = onUnauthorized(listener);

    // Act
    const result = request("/submissions");

    // Assert
    await expect(result).rejects.toBeInstanceOf(HttpError);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
  });

  test("a wrong password at /auth/login does not count as an expired session", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(401));
    const listener = vi.fn();
    const stop = onUnauthorized(listener);

    // Act
    const result = request("/auth/login", { method: "POST", body: {} });

    // Assert
    await expect(result).rejects.toBeInstanceOf(HttpError);
    expect(listener).not.toHaveBeenCalled();
    stop();
  });

  test("a 403 does not tell the listener", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(403, { message: "No." }));
    const listener = vi.fn();
    const stop = onUnauthorized(listener);

    // Act
    const result = request("/submissions/1", { method: "DELETE" });

    // Assert
    await expect(result).rejects.toBeInstanceOf(HttpError);
    expect(listener).not.toHaveBeenCalled();
    stop();
  });

  test("a listener that has stopped is no longer told", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(401));
    const listener = vi.fn();
    onUnauthorized(listener)();

    // Act
    await request("/submissions").catch(() => {});

    // Assert
    expect(listener).not.toHaveBeenCalled();
  });

  test("GET joins the path onto the one base URL and returns the parsed JSON", async () => {
    // Arrange
    const fetchMock = respond(200, [{ id: 1 }]);
    vi.stubGlobal("fetch", fetchMock);

    // Act
    const data = await request("/courses");

    // Assert
    expect(data).toEqual([{ id: 1 }]);
    expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/courses`, { method: "GET", headers: undefined, body: undefined, signal: expect.any(AbortSignal) });
  });

  test("a body is sent as JSON with the matching header", async () => {
    // Arrange
    const fetchMock = respond(201, { id: 2 });
    vi.stubGlobal("fetch", fetchMock);

    // Act
    await request("/submissions", { method: "POST", body: { major: "Finance" } });

    // Assert
    expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/submissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ major: "Finance" }),
      signal: expect.any(AbortSignal),
    });
  });

  test("a form is sent as multipart: the FormData itself, with no Content-Type of ours", async () => {
    // Arrange
    const fetchMock = respond(200, { courses: [] });
    vi.stubGlobal("fetch", fetchMock);
    const form = new FormData();
    form.append("consent", "true");

    // Act
    const data = await request("/me/transcript", { method: "POST", form });

    // Assert
    expect(data).toEqual({ courses: [] });
    expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/me/transcript`, {
      method: "POST",
      headers: undefined,
      body: form,
      signal: expect.any(AbortSignal),
    });
  });

  test("a form still carries the Bearer token, and only the token", async () => {
    // Arrange
    const fetchMock = respond(200, { courses: [] });
    vi.stubGlobal("fetch", fetchMock);
    setAuthToken("header.payload.signature");

    // Act
    await request("/me/transcript", { method: "POST", form: new FormData() });

    // Assert
    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      Authorization: "Bearer header.payload.signature",
    });
  });

  test("204 No Content resolves to null without reading a body", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(204));

    // Act
    const data = await request("/submissions/3", { method: "DELETE" });

    // Assert
    expect(data).toBeNull();
  });

  test("a rejected request throws HttpError carrying the status and the error body", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(404, { message: "Submission not found." }));

    // Act
    const error = await request("/submissions/9").catch((caught) => caught);

    // Assert
    expect(error).toBeInstanceOf(HttpError);
    expect(error.status).toBe(404);
    expect(error.body).toEqual({ message: "Submission not found." });
  });

  test("a rejected request with no JSON body still throws HttpError, with an empty body", async () => {
    // Arrange
    vi.stubGlobal("fetch", respond(500));

    // Act
    const error = await request("/courses").catch((caught) => caught);

    // Assert
    expect(error).toBeInstanceOf(HttpError);
    expect(error.body).toEqual({});
  });

  test("once a token is set, every request carries it as a Bearer header", async () => {
    // Arrange
    const fetchMock = respond(201, { id: 4 });
    vi.stubGlobal("fetch", fetchMock);
    setAuthToken("header.payload.signature");

    // Act
    await request("/courses");
    await request("/submissions", { method: "POST", body: { major: "Finance" } });

    // Assert
    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      Authorization: "Bearer header.payload.signature",
    });
    expect(fetchMock.mock.calls[1][1].headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer header.payload.signature",
    });
  });

  test("clearing the token stops sending the header", async () => {
    // Arrange
    const fetchMock = respond(200, []);
    vi.stubGlobal("fetch", fetchMock);
    setAuthToken("header.payload.signature");

    // Act
    setAuthToken(null);
    await request("/courses");

    // Assert
    expect(fetchMock.mock.calls[0][1].headers).toBeUndefined();
  });

  test("an unreachable server throws NetworkError instead of fetch's TypeError", async () => {
    // Arrange
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    // Act
    const error = await request("/courses").catch((caught) => caught);

    // Assert
    expect(error).toBeInstanceOf(NetworkError);
  });
});

describe("httpClient base URL", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  test("uses VITE_API_URL when it is set", async () => {
    // Arrange
    vi.stubEnv("VITE_API_URL", "http://api.example.test");
    vi.resetModules();

    // Act
    const { API_URL: configured } = await import("./httpClient");

    // Assert
    expect(configured).toBe("http://api.example.test");
  });

  test("falls back to localhost:8080 when VITE_API_URL is not set", async () => {
    // Arrange
    vi.stubEnv("VITE_API_URL", "");
    vi.resetModules();

    // Act
    const { API_URL: fallback } = await import("./httpClient");

    // Assert
    expect(fallback).toBe("http://localhost:8080");
  });

  describe("while the server wakes", () => {
    // A fetch that never answers on its own but honours the abort signal.
    const hangImpl = (url, init) =>
      new Promise((resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    const hang = () => vi.fn(hangImpl);
    const ok = { ok: true, status: 200, json: () => Promise.resolve({ ok: true }) };

    beforeEach(() => {
      vi.useFakeTimers();
      setWakeBudget(WAKE_BUDGET_MS);
    });

    afterEach(() => {
      vi.useRealTimers();
      setWakeBudget(0);
      resetConnectionStatus();
    });

    test("a request that gets no answer is cut off after the timeout", async () => {
      // Arrange
      setWakeBudget(0);
      vi.stubGlobal("fetch", hang());
      const result = request("/courses").catch((caught) => caught);

      // Act
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);

      // Assert
      expect(await result).toBeInstanceOf(NetworkError);
    });

    test("a GET lost to a timeout is sent again and resolves when the server answers", async () => {
      // Arrange
      const fetchMock = vi
        .fn()
        .mockImplementationOnce(hangImpl)
        .mockImplementationOnce(hangImpl)
        .mockResolvedValueOnce(ok);
      vi.stubGlobal("fetch", fetchMock);
      const result = request("/courses");

      // Act
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS * 2 + 60_000);

      // Assert
      await expect(result).resolves.toEqual({ ok: true });
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    test("a GET that keeps failing in a network error is retried, then gives up near the budget", async () => {
      // Arrange
      const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
      vi.stubGlobal("fetch", fetchMock);
      const result = request("/auth/me").catch((caught) => caught);

      // Act
      await vi.advanceTimersByTimeAsync(WAKE_BUDGET_MS + 1000);

      // Assert
      expect(await result).toBeInstanceOf(NetworkError);
      expect(fetchMock.mock.calls.length).toBeGreaterThan(5);
    });

    test("the waking signal stays on across the retries and goes off when it answers", async () => {
      // Arrange
      const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError("x")).mockRejectedValueOnce(new TypeError("x"));
      fetchMock.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(ok), 10_000)));
      vi.stubGlobal("fetch", fetchMock);
      const result = request("/courses");

      // Act
      await vi.advanceTimersByTimeAsync(5000);
      const during = getConnectionStatus().waking;
      await vi.advanceTimersByTimeAsync(30_000);
      await result;

      // Assert
      expect(during).toBe(true);
      expect(getConnectionStatus().waking).toBe(false);
    });

    test.each([
      ["POST", { method: "POST", body: {} }],
      ["PUT", { method: "PUT", body: {} }],
      ["DELETE", { method: "DELETE" }],
    ])("a %s is not sent again after a network error", async (_, options) => {
      // Arrange
      const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
      vi.stubGlobal("fetch", fetchMock);
      const result = request("/submissions", options).catch((caught) => caught);

      // Act
      await vi.advanceTimersByTimeAsync(WAKE_BUDGET_MS);

      // Assert
      expect(await result).toBeInstanceOf(NetworkError);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    test("an HTTP error status is never retried", async () => {
      // Arrange
      const fetchMock = respond(503, { message: "Down" });
      vi.stubGlobal("fetch", fetchMock);

      // Act
      const error = await request("/courses").catch((caught) => caught);

      // Assert
      expect(error).toBeInstanceOf(HttpError);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });
});
