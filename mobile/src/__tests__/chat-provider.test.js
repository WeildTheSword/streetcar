import { AppState, Text } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { ChatProvider, useChat } from "../lib/useChat";
import { openStream } from "../lib/chatStream";
import { json, mockApi } from "../testing/renderApp";

jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: jest.fn() }));
jest.mock("../lib/session", () => ({ useSession: () => ({ session: { token: "t" } }) }));

const person = { userId: 2, name: "Sarah Kim", role: "ALUMNI", subtitle: null, character: null };
const message = (id, mine = false) => ({ id, conversationId: 1, senderId: 2, mine, body: `hi ${id}`, sentAt: `2026-12-07T10:0${id}:00Z` });
const chat = (unreadCount = 0, last = null) => ({ id: 1, other: person, lastMessage: last, unreadCount, updatedAt: "2026-12-07T09:00:00Z" });

function Probe() {
  const { unread, live, conversations } = useChat();
  return (
    <Text testID="probe">
      {String(unread)}|{live ? "live" : "down"}|{conversations?.[0]?.lastMessage?.body ?? "none"}
    </Text>
  );
}

let streams;
beforeEach(() => {
  jest.useFakeTimers();
  streams = [];
  openStream.mockImplementation((handlers) => {
    const stream = { ...handlers, close: jest.fn() };
    streams.push(stream);
    return stream.close;
  });
});
afterEach(async () => {
  jest.useRealTimers();
});

const probe = () => screen.getByTestId("probe").children.join("");
const flush = () => act(async () => {});

describe("ChatProvider", () => {
  test("a live message updates the last message and the unread count, once even if repeated", async () => {
    // Arrange
    mockApi({ "GET /chat/conversations": json([chat(0)]) });
    await render(
      <ChatProvider>
        <Probe />
      </ChatProvider>,
    );
    await flush();
    await act(async () => streams[0].onOpen());

    // Act
    await act(async () => {
      streams[0].onEvent({ event: "message", data: { conversationId: 1, message: message(5) } });
      streams[0].onEvent({ event: "message", data: { conversationId: 1, message: message(5) } });
    });

    // Assert
    expect(probe()).toBe("1|live|hi 5");
  });

  test("when the stream drops it polls every 4 seconds and reconnects after 1, 2, then 5 seconds", async () => {
    // Arrange
    const fetch = mockApi({ "GET /chat/conversations": json([chat(0)]) });
    await render(
      <ChatProvider>
        <Probe />
      </ChatProvider>,
    );
    await flush();
    await act(async () => streams[0].onOpen());
    const calls = () => fetch.mock.calls.length;

    // Act
    await act(async () => streams[0].onClose());
    const before = calls();
    await act(async () => jest.advanceTimersByTime(1000));
    // Assert
    expect(streams).toHaveLength(2);
    expect(probe()).toContain("down");

    // Act
    await act(async () => streams[1].onClose());
    await act(async () => jest.advanceTimersByTime(1999));
    expect(streams).toHaveLength(2);
    await act(async () => jest.advanceTimersByTime(1));
    expect(streams).toHaveLength(3);
    await act(async () => streams[2].onClose());
    await act(async () => jest.advanceTimersByTime(4999));
    expect(streams).toHaveLength(3);
    await act(async () => jest.advanceTimersByTime(1));

    // Assert
    expect(streams).toHaveLength(4);
    expect(calls()).toBeGreaterThan(before);
  });

  test("while the stream is down a poll brings in a message the stream missed", async () => {
    // Arrange
    let list = [chat(0)];
    mockApi({ "GET /chat/conversations": () => json(list) });
    await render(
      <ChatProvider>
        <Probe />
      </ChatProvider>,
    );
    await flush();
    await act(async () => streams[0].onClose());
    list = [chat(2, message(7))];

    // Act
    await act(async () => jest.advanceTimersByTime(4000));

    // Assert
    expect(probe()).toBe("2|down|hi 7");
  });

  test("goes quiet in the background and reconnects on return", async () => {
    // Arrange
    let change;
    jest.spyOn(AppState, "addEventListener").mockImplementation((type, fn) => {
      change = fn;
      return { remove() {} };
    });
    mockApi({ "GET /chat/conversations": json([chat(0)]) });
    await render(
      <ChatProvider>
        <Probe />
      </ChatProvider>,
    );
    await flush();

    // Act
    await act(async () => change("background"));
    await act(async () => jest.advanceTimersByTime(30000));

    // Assert
    expect(streams[0].close).toHaveBeenCalled();
    expect(streams).toHaveLength(1);

    // Act
    await act(async () => change("active"));

    // Assert
    expect(streams).toHaveLength(2);
  });
});
