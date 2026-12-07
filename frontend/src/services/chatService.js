import { API_URL, getAuthToken, request } from "./httpClient";

/*
 * Live chat (SCRUM-196). Types, as the API sends them:
 *   ChatPerson  { userId, name, role, subtitle, character }
 *   ChatMessage { id, conversationId, senderId, mine, body, sentAt }
 *   ChatSummary { id, other: ChatPerson, lastMessage, unreadCount, updatedAt }
 */

export const MAX_BODY = 4000;

/** GET /chat/conversations: the caller's conversations, newest first. */
export const fetchConversations = () => request("/chat/conversations");

/** POST /chat/conversations: opens (or finds) the conversation with `{ userId }`, `{ alumnusId }` or `{ studentId }`. */
export const openConversation = (target) => request("/chat/conversations", { method: "POST", body: target });

/** GET /chat/conversations/{id}/messages: oldest first; with `after`, only those newer than that id. */
export const fetchMessages = (conversationId, after) =>
  request(`/chat/conversations/${conversationId}/messages${after != null ? `?after=${after}` : ""}`);

/** POST /chat/conversations/{id}/messages. */
export const sendMessage = (conversationId, body) =>
  request(`/chat/conversations/${conversationId}/messages`, { method: "POST", body: { body } });

/** POST /chat/conversations/{id}/read. */
export const markRead = (conversationId) =>
  request(`/chat/conversations/${conversationId}/read`, { method: "POST" });

/** GET /chat/unread: { count }. */
export const fetchUnread = () => request("/chat/unread");

/** GET /chat/contacts?q=: up to 30 people the caller may message. */
export const searchContacts = (query = "") =>
  request(`/chat/contacts?q=${encodeURIComponent(query)}`);

/* ── the stream ───────────────────────────────────────────── */

/**
 * An incremental server-sent events parser. `push(text)` takes whatever chunk
 * arrived, which may end mid-line or mid-frame, and returns the frames it
 * completed as `{ event, data }` (data being the raw string). Comment lines,
 * such as the ": ping" keep-alive, produce nothing.
 */
export function createSseParser() {
  let buffer = "";
  let event = "message";
  let data = [];

  return {
    push(chunk) {
      buffer += chunk;
      const frames = [];
      let newline;
      while ((newline = buffer.search(/\r\n|\n|\r/)) !== -1) {
        // A lone \r at the very end may be half of \r\n: wait for more.
        if (buffer[newline] === "\r" && newline === buffer.length - 1) break;
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(buffer.startsWith("\r\n", newline) ? newline + 2 : newline + 1);

        if (line === "") {
          if (data.length > 0) frames.push({ event, data: data.join("\n") });
          event = "message";
          data = [];
        } else if (line.startsWith(":")) {
          // a comment
        } else {
          const colon = line.indexOf(":");
          const field = colon === -1 ? line : line.slice(0, colon);
          let value = colon === -1 ? "" : line.slice(colon + 1);
          if (value.startsWith(" ")) value = value.slice(1);
          if (field === "event") event = value;
          else if (field === "data") data.push(value);
        }
      }
      return frames;
    },
  };
}

/** Seconds to wait before each reconnect try; the last one repeats. */
export const BACKOFF_MS = [1000, 2000, 5000, 10000];
/** How often the lists are fetched while the stream is down. */
export const POLL_MS = 4000;

/**
 * Keeps GET /chat/stream open for the signed-in user and calls `onEvent(name,
 * payload)` for each "message" and "read" frame. When the stream drops it
 * reconnects after 1, 2, 5, then every 10 seconds, and while it is down calls
 * `onPoll()` every 4 seconds so the screen still moves. `onOpen()` fires each
 * time the stream is up (a good moment to catch up on what was missed).
 * Returns a function that stops everything.
 */
export function connectChat({ onEvent, onOpen, onPoll }) {
  let stopped = false;
  let controller = null;
  let pollTimer = null;
  let wake = null;
  let attempt = 0;

  const startPolling = () => {
    if (pollTimer == null && onPoll) pollTimer = setInterval(onPoll, POLL_MS);
  };
  const stopPolling = () => {
    clearInterval(pollTimer);
    pollTimer = null;
  };
  const sleep = (ms) =>
    new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });

  async function readStream() {
    controller = new AbortController();
    const token = getAuthToken();
    const response = await fetch(`${API_URL}/chat/stream`, {
      headers: { Accept: "text/event-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: controller.signal,
    });
    if (!response.ok || !response.body) throw new Error(`Stream failed: ${response.status}`);
    stopPolling();
    attempt = 0;
    onOpen?.();
    const parser = createSseParser();
    const decoder = new TextDecoder();
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      for (const frame of parser.push(decoder.decode(value, { stream: true }))) {
        if (frame.event !== "message" && frame.event !== "read") continue;
        let payload;
        try {
          payload = JSON.parse(frame.data);
        } catch {
          continue;
        }
        onEvent(frame.event, payload);
      }
    }
  }

  (async () => {
    while (!stopped) {
      try {
        await readStream();
      } catch {
        // fall through to the wait below
      }
      if (stopped) break;
      startPolling();
      await sleep(BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)]);
      attempt += 1;
    }
  })();

  return () => {
    stopped = true;
    stopPolling();
    controller?.abort();
    wake?.();
  };
}
