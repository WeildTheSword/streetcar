import { useContext } from "react";
import { ChatContext } from "@/chat/chatContext";

/** The live chat state: conversations, the loaded threads, the unread count and the actions. */
export function useChat() {
  return useContext(ChatContext);
}
