import { SseParser, openStream } from "../lib/chatStream";

jest.unmock("../lib/chatStream");

describe("SseParser", () => {
  test("reads whole frames and ignores the ping comment", () => {
    // Arrange
    const parser = new SseParser();

    // Act
    const out = parser.feed(': ping\n\nevent: read\ndata: {"conversationId":1,"userId":5}\n\n');

    // Assert
    expect(out).toEqual([{ event: "read", data: '{"conversationId":1,"userId":5}' }]);
  });

  test("puts a frame back together when a chunk ends in the middle of a line", () => {
    // Arrange
    const parser = new SseParser();

    // Act
    const first = parser.feed("event: mess");
    const second = parser.feed('age\ndata: {"a":');
    const third = parser.feed("1}\n");
    const fourth = parser.feed("\nevent: read\r\ndata: 2\r\n\r\n");

    // Assert
    expect([first, second, third]).toEqual([[], [], []]);
    expect(fourth).toEqual([
      { event: "message", data: '{"a":1}' },
      { event: "read", data: "2" },
    ]);
  });

  test("joins several data lines with a newline and defaults the event to message", () => {
    // Arrange
    const parser = new SseParser();

    // Act
    const out = parser.feed("data: one\ndata: two\n\n");

    // Assert
    expect(out).toEqual([{ event: "message", data: "one\ntwo" }]);
  });
});

class FakeXhr {
  static last = null;
  headers = {};
  responseText = "";
  readyState = 0;
  status = 0;
  constructor() {
    FakeXhr.last = this;
  }
  open(method, url) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(k, v) {
    this.headers[k] = v;
  }
  send() {}
  abort() {
    this.aborted = true;
    this.onabort?.();
  }
  answer(status) {
    this.status = status;
    this.readyState = 2;
    this.onreadystatechange();
  }
  receive(text) {
    this.responseText += text;
    this.readyState = 3;
    this.onprogress();
  }
}

describe("openStream", () => {
  beforeEach(() => {
    globalThis.XMLHttpRequest = FakeXhr;
  });

  test("asks with the bearer token and delivers events as the text grows, JSON parsed", () => {
    // Arrange
    const events = [];
    const onOpen = jest.fn();
    openStream({ token: "abc", onOpen, onEvent: (e) => events.push(e) });
    const xhr = FakeXhr.last;

    // Act
    xhr.answer(200);
    xhr.receive('event: message\ndata: {"conversationId":1,"mess');
    xhr.receive('age":{"id":9}}\n\n: ping\n\n');

    // Assert
    expect(xhr.url).toBe("http://api.test/chat/stream");
    expect(xhr.headers.Authorization).toBe("Bearer abc");
    expect(xhr.headers.Accept).toBe("text/event-stream");
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(events).toEqual([{ event: "message", data: { conversationId: 1, message: { id: 9 } } }]);
  });

  test("reports one close when the server ends it, and none after close() is called", () => {
    // Arrange
    const onClose = jest.fn();
    openStream({ token: "abc", onClose });
    const ended = FakeXhr.last;
    ended.answer(200);

    // Act
    ended.onload();
    ended.onerror();

    // Assert
    expect(onClose).toHaveBeenCalledTimes(1);

    // Arrange
    const quiet = jest.fn();
    const close = openStream({ token: "abc", onClose: quiet });

    // Act
    close();

    // Assert
    expect(quiet).not.toHaveBeenCalled();
  });

  test("an answer that is not 200 closes it without opening", () => {
    // Arrange
    const onOpen = jest.fn();
    const onClose = jest.fn();
    openStream({ token: "abc", onOpen, onClose });

    // Act
    FakeXhr.last.answer(403);

    // Assert
    expect(onOpen).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
