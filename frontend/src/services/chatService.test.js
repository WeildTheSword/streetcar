import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BACKOFF_MS, POLL_MS, connectChat, createSseParser } from "./chatService";
import { setAuthToken } from "./httpClient";

describe("createSseParser", () => {
  test("returns a frame once its blank line arrives", () => {
    // Arrange
    const parser = createSseParser();

    // Act
    const frames = parser.push('event: message\ndata: {"a":1}\n\n');

    // Assert
    expect(frames).toEqual([{ event: "message", data: '{"a":1}' }]);
  });

  test("joins a frame split across chunks, even mid-line", () => {
    // Arrange
    const parser = createSseParser();

    // Act
    const first = parser.push("event: re");
    const second = parser.push('ad\ndata: {"conversationId":1,');
    const third = parser.push('"userId":5}\n');
    const fourth = parser.push("\n");

    // Assert
    expect([first, second, third]).toEqual([[], [], []]);
    expect(fourth).toEqual([{ event: "read", data: '{"conversationId":1,"userId":5}' }]);
  });

  test("ignores ping comments and reads CRLF line ends and several frames at once", () => {
    // Arrange
    const parser = createSseParser();

    // Act
    const frames = parser.push(': ping\r\n\r\nevent: read\r\ndata: 1\r\n\r\ndata: two\ndata: lines\n\n');

    // Assert
    expect(frames).toEqual([
      { event: "read", data: "1" },
      { event: "message", data: "two\nlines" },
    ]);
  });
});

function streamOf(...chunks) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      controller.close();
    },
  });
}

const flush = async () => {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
};

describe("connectChat", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setAuthToken("tok-1");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    setAuthToken(null);
  });

  test("opens the stream with the bearer token and dispatches message and read events", async () => {
    // Arrange
    const message = { id: 9, conversationId: 1, body: "hi", mine: false };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      body: streamOf(
        `event: message\ndata: ${JSON.stringify({ conversationId: 1, message })}\n\n: ping\n\n`,
        'event: read\ndata: {"conversationId":1,"userId":5}\n\n',
      ),
    });
    vi.stubGlobal("fetch", fetchMock);
    const onEvent = vi.fn();
    const onOpen = vi.fn();

    // Act
    const stop = connectChat({ onEvent, onOpen });
    await flush();

    // Assert
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/chat\/stream$/);
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ Authorization: "Bearer tok-1", Accept: "text/event-stream" });
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenNthCalledWith(1, "message", { conversationId: 1, message });
    expect(onEvent).toHaveBeenNthCalledWith(2, "read", { conversationId: 1, userId: 5 });
    stop();
  });

  test("polls every 4 seconds while the stream is down and reconnects with the 1, 2, 5, 10 second backoff", async () => {
    // Arrange
    const fetchMock = vi.fn().mockRejectedValue(new Error("down"));
    vi.stubGlobal("fetch", fetchMock);
    const onPoll = vi.fn();

    // Act
    const stop = connectChat({ onEvent: vi.fn(), onPoll });
    await flush();
    const attempts = [fetchMock.mock.calls.length];
    for (const wait of BACKOFF_MS) {
      await vi.advanceTimersByTimeAsync(wait);
      attempts.push(fetchMock.mock.calls.length);
    }
    const polledBefore = onPoll.mock.calls.length;
    await vi.advanceTimersByTimeAsync(POLL_MS);

    // Assert
    expect(attempts).toEqual([1, 2, 3, 4, 5]);
    expect(polledBefore).toBeGreaterThanOrEqual(4);
    expect(onPoll.mock.calls.length).toBeGreaterThan(polledBefore);
    stop();
  });

  test("stops polling once the stream is back, and stops everything when told to", async () => {
    // Arrange
    const open = { ok: true, body: new ReadableStream({ start() {} }) };
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(open);
    vi.stubGlobal("fetch", fetchMock);
    const onPoll = vi.fn();
    const onOpen = vi.fn();

    // Act
    const stop = connectChat({ onEvent: vi.fn(), onPoll, onOpen });
    await flush();
    await vi.advanceTimersByTimeAsync(BACKOFF_MS[0]);
    const polls = onPoll.mock.calls.length;
    await vi.advanceTimersByTimeAsync(POLL_MS * 3);
    stop();
    const calls = fetchMock.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);

    // Assert
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onPoll.mock.calls.length).toBe(polls);
    expect(fetchMock.mock.calls.length).toBe(calls);
  });
});
