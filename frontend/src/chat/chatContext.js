import { createContext } from "react";
import { openConversation } from "@/services/chatService";

const none = () => Promise.resolve(null);

/** What a component outside ChatProvider sees: no conversations, nothing unread, nothing to do. */
export const IDLE_CHAT = {
  conversations: null,
  unread: 0,
  threads: {},
  refresh: none,
  loadThread: none,
  setActive: () => {},
  send: none,
  start: openConversation,
};

export const ChatContext = createContext(IDLE_CHAT);
