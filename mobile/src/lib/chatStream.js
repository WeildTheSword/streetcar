// The live stream (GET /chat/stream, server-sent events) for React Native.
//
// React Native has no EventSource and its fetch has no streaming body, so this
// reads the response of an XMLHttpRequest as it grows (onprogress, responseText).
// That is the same technique react-native-sse uses; it is done here in about
// forty lines so the bearer header, the parsing and the tests stay ours.
import { API_URL } from "./api";

/** Turns chunks of an event stream into events. A chunk may end anywhere, even
 *  inside a line, so the unfinished tail is kept for the next one. */
export class SseParser {
  constructor() {
    this.buffer = "";
    this.event = "message";
    this.data = [];
  }

  /** Feeds the next piece of text; returns the events it completed, as {event, data}. */
  feed(chunk) {
    this.buffer += chunk;
    const lines = this.buffer.split(/\r\n|\r|\n/);
    this.buffer = lines.pop();
    const out = [];
    for (const line of lines) {
      if (line === "") {
        if (this.data.length) out.push({ event: this.event, data: this.data.join("\n") });
        this.event = "message";
        this.data = [];
      } else if (line.startsWith(":")) {
        // a comment, such as the server's ping
      } else {
        const at = line.indexOf(":");
        const field = at < 0 ? line : line.slice(0, at);
        const value = at < 0 ? "" : line.slice(at + 1).replace(/^ /, "");
        if (field === "event") this.event = value;
        else if (field === "data") this.data.push(value);
      }
    }
    return out;
  }
}

/**
 * Opens the stream. Calls onOpen once the server answers 200, onEvent({event, data})
 * (data parsed as JSON when it is) for each frame, and onClose() once when it ends
 * for any reason. Returns close(), which ends it without calling onClose.
 */
export function openStream({ token, onOpen, onEvent, onClose }) {
  const xhr = new XMLHttpRequest();
  const parser = new SseParser();
  let seen = 0;
  let opened = false;
  let done = false;

  const finish = () => {
    if (done) return;
    done = true;
    onClose?.();
  };
  const read = () => {
    if (done) return;
    const text = xhr.responseText || "";
    if (text.length > seen) {
      const chunk = text.slice(seen);
      seen = text.length;
      for (const frame of parser.feed(chunk)) {
        let data = frame.data;
        try {
          data = JSON.parse(frame.data);
        } catch {
          // not JSON: left as text
        }
        onEvent?.({ event: frame.event, data });
      }
    }
  };

  xhr.open("GET", `${API_URL}/chat/stream`);
  xhr.setRequestHeader("Accept", "text/event-stream");
  xhr.setRequestHeader("Cache-Control", "no-cache");
  if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
  xhr.timeout = 0;
  xhr.onreadystatechange = () => {
    if (done) return;
    if (xhr.readyState >= 2 && !opened) {
      if (xhr.status === 200) {
        opened = true;
        onOpen?.();
      } else if (xhr.status !== 0) {
        xhr.abort();
        finish();
      }
    }
  };
  xhr.onprogress = read;
  xhr.onload = () => {
    read();
    finish();
  };
  xhr.onerror = finish;
  xhr.ontimeout = finish;
  xhr.onabort = finish;
  xhr.send();

  return () => {
    done = true;
    try {
      xhr.abort();
    } catch {
      // already closed
    }
  };
}
