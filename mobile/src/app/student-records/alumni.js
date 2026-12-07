import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AlumniIcon } from "../../components/character/AlumniIcon";
import { Body, Button, Card, ErrorText, Eyebrow, Field, Loadable, Screen, styles as ui } from "../../components/ui";
import { MessageButton } from "../../components/chat/MessageButton";
import { Pill, StudentPageHeader } from "../../components/student/StudentPage";
import { api } from "../../lib/api";
import { colons } from "../../lib/prose";
import { useLoad } from "../../lib/useLoad";
import { colors } from "../../theme";

const MAX_MESSAGE = 500;
const STATUS_TONE = { reply: "mint", sent: "sky", draft: "muted", warm: "amber" };

/** The inline "Reach out" form under one alum. */
function ReachOutForm({ alum, onSent, onClose }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);

  async function send() {
    const trimmed = message.trim();
    if (!trimmed) return setError("Write a message first.");
    if (trimmed.length > MAX_MESSAGE) return setError(`Keep it to ${MAX_MESSAGE} characters.`);
    setError(null);
    setSending(true);
    try {
      await api.startConversation(alum.id, trimmed);
      onSent();
    } catch (e) {
      setError(e.message);
      setSending(false);
    }
  }

  return (
    <View style={{ marginTop: 10 }}>
      <Field
        label={`Message to ${alum.name}`}
        value={message}
        onChangeText={setMessage}
        placeholder="Introduce yourself and say what you would like to learn."
        multiline
        style={{ minHeight: 84, textAlignVertical: "top" }}
      />
      <Text style={styles.count}>
        {message.trim().length}/{MAX_MESSAGE}
      </Text>
      <ErrorText>{error}</ErrorText>
      <View style={[ui.row, { marginTop: 8 }]}>
        <Button title="Send" busy={sending} onPress={send} style={{ flex: 1 }} />
        <Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

/** Alumni: every alum on Streetcar, where the student stands with each, and a way to reach out. */
export default function StudentAlumni() {
  const { data, error, loading, reload } = useLoad(api.myAlumni);
  const [openId, setOpenId] = useState(null);
  const talkingTo = data?.filter((a) => a.status).length ?? 0;

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <StudentPageHeader title="Alumni" lede="Alumni on Streetcar, and where each conversation stands." />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(alumni) => (
          <Card>
            <Eyebrow>
              {alumni.length} alumni · talking to {talkingTo}
            </Eyebrow>
            {alumni.length === 0 && <Body muted>No alumni on Streetcar yet.</Body>}
            {alumni.map((a, i) => (
              <View key={a.id}>
                {i > 0 && <View style={ui.divider} />}
                <View style={ui.row}>
                  <AlumniIcon name={a.name} id={a.id} character={a.character} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>
                      {a.name} &apos;{String(a.gradYear).slice(-2)}
                    </Text>
                    <Text style={styles.sub}>
                      {a.currentRole} · {a.school} · {a.city}
                    </Text>
                  </View>
                  {a.status ? (
                    <Pill tone={STATUS_TONE[a.status]}>{a.statusLabel}</Pill>
                  ) : (
                    openId !== a.id && (
                      <Button
                        title="Reach out"
                        variant="secondary"
                        onPress={() => setOpenId(a.id)}
                        style={styles.small}
                      />
                    )
                  )}
                </View>
                <MessageButton target={{ alumnusId: a.id }} style={{ alignItems: "flex-start", marginTop: 8 }} />
                {a.snippet ? (
                  <Body muted style={{ fontSize: 13, marginTop: 6 }} numberOfLines={2}>
                    {colons(a.snippet)}
                  </Body>
                ) : null}
                {openId === a.id && (
                  <ReachOutForm
                    alum={a}
                    onClose={() => setOpenId(null)}
                    onSent={() => {
                      setOpenId(null);
                      reload();
                    }}
                  />
                )}
              </View>
            ))}
          </Card>
        )}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  count: { fontSize: 11, color: colors.muted2, textAlign: "right", marginTop: -8 },
  small: { minHeight: 34, paddingVertical: 6, paddingHorizontal: 12 },
});
