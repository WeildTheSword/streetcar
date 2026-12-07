import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/auth/useAuth";
import { ChatContext } from "@/chat/chatContext";
import { mergeMessages } from "@/lib/chatFormat";
import {
  connectChat,
  fetchConversations,
  fetchMessages,
  markRead,
  openConversation,
  sendMessage,
} from "@/services/chatService";

const newestFirst = (list) => [...list].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));

/**
 * Holds the signed-in user's conversations and the threads they have opened,
 * and keeps them live: the stream pushes new messages, and when it is down the
 * lists are polled. Mounted once, so the navigation badge and the open thread
 * read the same state.
 */
export function ChatProvider({ children }) {
  const { session } = useAuth();
  const token = session?.token ?? null;

  const [conversations, setConversationsState] = useState(null);
  const [threads, setThreadsState] = useState({});
  // The refs are what the stream's handlers read; the state is what renders.
  const convsRef = useRef(null);
  const threadsRef = useRef({});
  const activeRef = useRef(null);

  const setConversations = useCallback((next) => {
    convsRef.current = next;
    setConversationsState(next);
  }, []);
  const setThreads = useCallback((next) => {
    threadsRef.current = next;
    setThreadsState(next);
  }, []);

  const readNow = useCallback(
    (id) => {
      markRead(id).catch(() => {});
      const list = convsRef.current;
      if (list?.some((c) => c.id === id && c.unreadCount > 0)) {
        setConversations(list.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)));
      }
    },
    [setConversations],
  );

  const refresh = useCallback(async () => {
    const fresh = await fetchConversations();
    const active = activeRef.current;
    setConversations(
      newestFirst(fresh).map((c) => (c.id === active && c.unreadCount > 0 ? { ...c, unreadCount: 0 } : c)),
    );
    if (active != null && fresh.some((c) => c.id === active && c.unreadCount > 0)) readNow(active);
    return fresh;
  }, [setConversations, readNow]);

  const addMessage = useCallback(
    (message) => {
      const id = message.conversationId;
      if (threadsRef.current[id]) {
        setThreads({ ...threadsRef.current, [id]: mergeMessages(threadsRef.current[id], [message]) });
      }
      const list = convsRef.current;
      const known = list?.find((c) => c.id === id);
      if (!known) {
        refresh().catch(() => {});
        return;
      }
      // Seen already (the sender's own POST, then the stream): count it once.
      if (known.lastMessage && known.lastMessage.id >= message.id) return;
      const viewing = activeRef.current === id;
      const unreadCount = message.mine || viewing ? 0 : known.unreadCount + 1;
      setConversations(
        newestFirst(
          list.map((c) =>
            c.id === id ? { ...c, lastMessage: message, updatedAt: message.sentAt, unreadCount } : c,
          ),
        ),
      );
      if (viewing && !message.mine) readNow(id);
    },
    [refresh, readNow, setConversations, setThreads],
  );

  const handleEvent = useCallback(
    (name, payload) => {
      if (name === "message" && payload?.message) {
        addMessage(payload.message);
      } else if (name === "read") {
        // Someone else reading does not change my count; me reading on another device does.
        const convo = convsRef.current?.find((c) => c.id === payload.conversationId);
        if (convo && payload.userId !== convo.other.userId && convo.unreadCount > 0) {
          setConversations(convsRef.current.map((c) => (c === convo ? { ...c, unreadCount: 0 } : c)));
        }
      }
    },
    [addMessage, setConversations],
  );

  // What a down stream misses: the lists, and the open thread after its newest message.
  const catchUp = useCallback(async () => {
    await refresh();
    const active = activeRef.current;
    const thread = active != null ? threadsRef.current[active] : null;
    if (thread) {
      const after = thread.length > 0 ? thread[thread.length - 1].id : undefined;
      const fresh = await fetchMessages(active, after);
      if (fresh.length > 0) setThreads({ ...threadsRef.current, [active]: mergeMessages(threadsRef.current[active], fresh) });
    }
  }, [refresh, setThreads]);

  useEffect(() => {
    if (!token) {
      setConversations(null);
      setThreads({});
      activeRef.current = null;
      return undefined;
    }
    catchUp().catch(() => {});
    return connectChat({
      onEvent: handleEvent,
      onOpen: () => catchUp().catch(() => {}),
      onPoll: () => catchUp().catch(() => {}),
    });
  }, [token, handleEvent, catchUp, setConversations, setThreads]);

  const loadThread = useCallback(
    async (id) => {
      const messages = await fetchMessages(id);
      setThreads({ ...threadsRef.current, [id]: mergeMessages(threadsRef.current[id], messages) });
      return messages;
    },
    [setThreads],
  );

  const setActive = useCallback(
    (id) => {
      activeRef.current = id;
      if (id != null) readNow(id);
    },
    [readNow],
  );

  const send = useCallback(
    async (id, body) => {
      const message = await sendMessage(id, body);
      addMessage(message);
      return message;
    },
    [addMessage],
  );

  const start = useCallback(
    async (target) => {
      const summary = await openConversation(target);
      const list = convsRef.current ?? [];
      if (!list.some((c) => c.id === summary.id)) setConversations(newestFirst([summary, ...list]));
      return summary;
    },
    [setConversations],
  );

  const unread = (conversations ?? []).reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const value = useMemo(
    () => ({ conversations, unread, threads, refresh, loadThread, setActive, send, start }),
    [conversations, unread, threads, refresh, loadThread, setActive, send, start],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}
