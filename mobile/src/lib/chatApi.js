// Every REST route of the live chat (SCRUM-196), over the app's one request().
import { request } from "./api";

export const MAX_BODY = 4000;

export const chatApi = {
  conversations: () => request("/chat/conversations"),
  /** Opens (or returns) the 1:1 conversation. `target` is one of {userId}, {alumnusId}, {studentId}. */
  open: (target) => request("/chat/conversations", { method: "POST", body: target }),
  messages: (id, after) =>
    request(`/chat/conversations/${id}/messages${after != null ? `?after=${encodeURIComponent(after)}` : ""}`),
  send: (id, body) => request(`/chat/conversations/${id}/messages`, { method: "POST", body: { body } }),
  markRead: (id) => request(`/chat/conversations/${id}/read`, { method: "POST" }),
  unread: () => request("/chat/unread"),
  contacts: (q = "") => request(`/chat/contacts?q=${encodeURIComponent(q.trim())}`),
};
