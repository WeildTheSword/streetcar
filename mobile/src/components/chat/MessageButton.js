import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Button, ErrorText } from "../ui";
import { useChat } from "../../lib/useChat";

/** "Message": opens the conversation with one person and goes to it. `target` is
 *  {alumnusId}, {studentId} or {userId}, whichever id the screen has. */
export function MessageButton({ target, style }) {
  const { openChat } = useChat();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      const chat = await openChat(target);
      router.push(`/messages/${chat.id}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={style}>
      <Button title="Message" variant="secondary" busy={busy} onPress={open} style={{ minHeight: 34, paddingVertical: 6, paddingHorizontal: 14 }} />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}
