import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { chatApi } from "./chatApi";
import { openStream } from "./chatStream";
import { useSession } from "./session";

/* ══ Live chat (SCRUM-196) ═══════════════════════════════
   One provider, mounted once for a signed-in user, owns the conversation list,
   the unread count and the live stream. While the stream is down the list is
   polled instead (and an open thread polls for what it is missing), so a dead
   stream degrades to a few seconds' delay rather than to nothing. */

export const BACKOFF_MS = [1000, 2000, 5000, 10000];
export const POLL_MS = 4000;

const ChatContext = createContext(null);

const newestFirst = (list) => [...list].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));

/** Puts one message into the list: the conversation's last message, time and unread count. */
function withMessage(list, conversationId, message, openId) {
  const at = list.findIndex((c) => c.id === conversationId);
  if (at < 0) return list;
  const c = list[at];
  if (c.lastMessage?.id === message.id) return list;
  const unreadCount = !message.mine && openId !== conversationId ? c.unreadCount + 1 : c.unreadCount;
  const next = [...list];
  next[at] = { ...c, lastMessage: message, updatedAt: message.sentAt, unreadCount };
  return newestFirst(next);
}

/** What the callbacks share without rendering: the open thread, who listens, the current refresh. */
class Shared {
  openId = null;
  listeners = new Set();
  refresh = async () => {};
  open(id) {
    this.openId = id;
  }
  use(refresh) {
    this.refresh = refresh;
  }
}

/** Holds the chat for the signed-in user. */
export function ChatProvider({ children }) {
  const { session } = useSession();
  const token = session?.token ?? null;
  const [conversations, setConversations] = useState(null);
  const [live, setLive] = useState(false);
  // mutable state the callbacks share, kept out of renders
  const [box] = useState(() => new Shared());

  useEffect(() => {
    if (!token) return undefined;
    let stopped = false;
    let paused = AppState.currentState === "background";
    let attempt = 0;
    let closeStream = null;
    let retry = null;
    let poll = null;

    const refresh = async () => {
      try {
        const list = await chatApi.conversations();
        if (!stopped) setConversations(newestFirst(list));
      } catch {
        // offline or asleep: the next poll or reconnect tries again
      }
    };
    box.use(refresh);
    const startPoll = () => {
      if (poll) return;
      poll = setInterval(refresh, POLL_MS);
    };
    const stopPoll = () => {
      clearInterval(poll);
      poll = null;
    };
    const emit = (event) => box.listeners.forEach((fn) => fn(event));

    const onEvent = ({ event, data }) => {
      if (event === "message" && data?.message) {
        const { conversationId, message } = data;
        setConversations((list) => {
          if (list && list.some((c) => c.id === conversationId)) return withMessage(list, conversationId, message, box.openId);
          refresh();
          return list;
        });
        emit({ type: "message", conversationId, message });
      } else if (event === "read") {
        refresh();
        emit({ type: "read", conversationId: data?.conversationId, userId: data?.userId });
      }
    };

    const connect = () => {
      if (stopped || paused || closeStream) return;
      closeStream = openStream({
        token,
        onOpen: () => {
          attempt = 0;
          stopPoll();
          setLive(true);
          refresh();
        },
        onEvent,
        onClose: () => {
          closeStream = null;
          setLive(false);
          startPoll();
          if (stopped || paused) return;
          retry = setTimeout(connect, BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)]);
          attempt += 1;
        },
      });
    };

    const pause = () => {
      paused = true;
      clearTimeout(retry);
      stopPoll();
      const close = closeStream;
      closeStream = null;
      close?.();
      setLive(false);
    };
    const resume = () => {
      paused = false;
      attempt = 0;
      refresh();
      startPoll();
      connect();
    };

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") pause();
      else if (state === "active" && paused) resume();
    });

    refresh();
    startPoll();
    if (!paused) connect();

    return () => {
      stopped = true;
      sub.remove();
      clearTimeout(retry);
      stopPoll();
      closeStream?.();
      box.use(async () => {});
      setConversations(null);
      setLive(false);
    };
  }, [token, box]);

  const subscribe = useCallback((fn) => {
    box.listeners.add(fn);
    return () => box.listeners.delete(fn);
  }, [box]);
  const setOpen = useCallback((id) => {
    box.open(id);
  }, [box]);
  const refresh = useCallback(() => box.refresh(), [box]);
  const markRead = useCallback((id) => {
    setConversations((list) => list?.map((c) => (c.id === id && c.unreadCount ? { ...c, unreadCount: 0 } : c)) ?? list);
    return chatApi.markRead(id).catch(() => {});
  }, []);
  /** Notes a message this phone sent (the stream will echo it; the list dedupes by id). */
  const noteSent = useCallback((conversationId, message) => {
    setConversations((list) => (list ? withMessage(list, conversationId, message, box.openId) : list));
  }, [box]);
  /** Opens or finds the conversation with {userId}, {alumnusId} or {studentId}. */
  const openChat = useCallback(async (target) => {
    const summary = await chatApi.open(target);
    setConversations((list) => newestFirst([...(list ?? []).filter((c) => c.id !== summary.id), summary]));
    return summary;
  }, []);

  const unread = useMemo(() => (conversations ?? []).reduce((n, c) => n + (c.unreadCount || 0), 0), [conversations]);
  const value = useMemo(
    () => ({ conversations, live, unread, subscribe, setOpen, refresh, markRead, noteSent, openChat }),
    [conversations, live, unread, subscribe, setOpen, refresh, markRead, noteSent, openChat],
  );
  return createElement(ChatContext.Provider, { value }, children);
}

const NONE = {
  conversations: null,
  live: false,
  unread: 0,
  subscribe: () => () => {},
  setOpen: () => {},
  refresh: async () => {},
  markRead: async () => {},
  noteSent: () => {},
  openChat: async () => {
    throw new Error("Chat is not available.");
  },
};

/** The chat state; inert outside the provider, so a screen can render on its own. */
export function useChat() {
  return useContext(ChatContext) ?? NONE;
}
