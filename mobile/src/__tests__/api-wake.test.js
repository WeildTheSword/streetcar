import { ApiError, REQUEST_TIMEOUT_MS, WAKE_BUDGET_MS, request, setWakeBudget } from "../lib/api";

const OK = { ok: true, status: 200, json: () => Promise.resolve({ ok: true }) };
// A fetch that never answers on its own but honours the abort signal.
const hang = (url, init) =>
  new Promise((resolve, reject) => {
    init.signal.addEventListener("abort", () => reject(new Error("aborted")));
  });

beforeEach(() => {
  jest.useFakeTimers();
  setWakeBudget(WAKE_BUDGET_MS);
});
afterEach(() => {
  jest.useRealTimers();
  setWakeBudget(0);
});

describe("the API client while the server wakes", () => {
  test("a request with no answer is cut off after the timeout", async () => {
    // Arrange
    setWakeBudget(0);
    jest.spyOn(globalThis, "fetch").mockImplementation(hang);
    const result = request("/courses").catch((error) => error);

    // Act
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);

    // Assert
    expect(await result).toBeInstanceOf(ApiError);
  });

  test("a GET lost to a timeout or a network error is sent again until the server answers", async () => {
    // Arrange
    const fetchMock = jest
      .spyOn(globalThis, "fetch")
      .mockImplementationOnce(hang)
      .mockRejectedValueOnce(new TypeError("Network request failed"))
      .mockResolvedValueOnce(OK);
    const result = request("/courses");

    // Act
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 30_000);

    // Assert
    await expect(result).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test("a GET gives up with the not-answering error once the wait is spent", async () => {
    // Arrange
    const fetchMock = jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Network request failed"));
    const result = request("/me/summary").catch((error) => error);

    // Act
    await jest.advanceTimersByTimeAsync(WAKE_BUDGET_MS + 1000);

    // Assert
    const error = await result;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/three minutes/);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(5);
  });

  test.each([
    ["POST", { method: "POST", body: {} }],
    ["PUT", { method: "PUT", body: {} }],
    ["DELETE", { method: "DELETE" }],
  ])("a %s is sent once and not again", async (_, options) => {
    // Arrange
    const fetchMock = jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Network request failed"));
    const result = request("/submissions", options).catch((error) => error);

    // Act
    await jest.advanceTimersByTimeAsync(WAKE_BUDGET_MS);

    // Assert
    expect(await result).toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("an HTTP error status is not retried", async () => {
    // Arrange
    const fetchMock = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: false, status: 503, json: () => Promise.resolve({ message: "Down" }) });

    // Act
    const error = await request("/courses").catch((caught) => caught);

    // Assert
    expect(error.status).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
