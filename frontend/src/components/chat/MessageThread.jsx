import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Message, MessageContent, MessageFooter } from "@/components/ui/message";
import { Button } from "@/components/ui/button";
import { MAX_BODY } from "@/services/chatService";
import { groupByDay, messageTime } from "@/lib/chatFormat";

/** The bubbles, oldest to newest, under their day headings. Mine sit right in the burgundy, theirs left in grey. */
export function MessageList({ messages }) {
  const endRef = useRef(null);
  const newest = messages[messages.length - 1]?.id;

  // The newest message stays in view as the thread opens and as more arrive.
  useLayoutEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [newest]);

  if (messages.length === 0) {
    return <p className="m-auto text-[13.5px] text-muted-ink">No messages yet. Say hello below.</p>;
  }
  return (
    <div className="flex flex-col gap-1 px-5 py-4">
      {groupByDay(messages).map((group) => (
        <section key={group.label + group.messages[0].id} aria-label={group.label} className="flex flex-col gap-2">
          <h3 className="eyebrow py-2 text-center">{group.label}</h3>
          {group.messages.map((message) => (
            <Message key={message.id} align={message.mine ? "end" : "start"}>
              <MessageContent>
                <Bubble variant={message.mine ? "burgundy" : "muted"} align={message.mine ? "end" : "start"}>
                  <BubbleContent className="text-[14px] whitespace-pre-wrap">{message.body}</BubbleContent>
                </Bubble>
                <MessageFooter>
                  <time dateTime={message.sentAt} className="tnum">{messageTime(message.sentAt)}</time>
                </MessageFooter>
              </MessageContent>
            </Message>
          ))}
        </section>
      ))}
      <div ref={endRef} />
    </div>
  );
}

/** The box under the thread: Enter sends, Shift+Enter starts a new line. */
export function Composer({ onSend, name }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const box = useRef(null);
  const empty = text.trim().length === 0;

  useEffect(() => {
    box.current?.focus();
  }, [name]);

  async function submit(event) {
    event?.preventDefault();
    if (empty || sending) return;
    setSending(true);
    setError(null);
    try {
      await onSend(text.trim());
      setText("");
    } catch {
      setError("Your message did not send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form onSubmit={submit} className="border-t border-hairline bg-surface px-4 py-3">
      {error && <p role="alert" className="mb-2 text-[12.5px] text-rose">{error}</p>}
      <div className="flex items-end gap-2">
        <textarea
          ref={box}
          aria-label={`Message ${name}`}
          placeholder={`Message ${name}`}
          rows={1}
          maxLength={MAX_BODY}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          className="max-h-32 min-h-9 flex-1 resize-none rounded-[10px] border border-hairline-strong bg-white px-3 py-2 text-[14px] text-ink outline-none placeholder:text-muted-ink-2 focus-visible:ring-[3px] focus-visible:ring-burgundy/25"
        />
        <Button type="submit" disabled={empty || sending}>
          Send
        </Button>
      </div>
    </form>
  );
}
