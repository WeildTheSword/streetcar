import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { Body, Button, Card, Eyebrow } from "../ui";
import { SaveError } from "../SaveError";
import { api } from "../../lib/api";
import { colons } from "../../lib/prose";
import { MAX_SECONDS, recordingName, recordingOptions, timeLabel, voiceErrorMessage } from "../../lib/voiceRecording";
import { colors } from "../../theme";

export const MAX_CONCERNS = 6;
export const MAX_TITLE = 60;
export const MAX_DETAIL = 300;

const EMPTY = "Nothing yet. Talk it through or type it out.";
const CONSENT = "Your recording is sent to a transcription service to be written down, and it is not kept.";
const DENIED = "The microphone is turned off for Streetcar. Turn it on in your phone's settings to talk it through, or type it out.";

/** One concern as the card and the API carry it: only a title and a detail. */
const plain = (c) => ({ title: c.title, detail: c.detail });

/** The microphone: a button to start, then a timer and a stop, then the wait while the recording is summarized.
 *  Mounted only when GET /me/voice says it is available, as it holds the recorder. */
function VoiceRecorder({ onProposed, onError }) {
  const recorder = useAudioRecorder(recordingOptions());
  const [phase, setPhase] = useState("idle"); // idle | recording | summarizing
  const [seconds, setSeconds] = useState(0);
  const timer = useRef(null);
  const recording = useRef(false);

  const clock = () => {
    clearInterval(timer.current);
    timer.current = null;
  };

  const finish = useCallback(async () => {
    if (!recording.current) return;
    recording.current = false;
    clock();
    setPhase("summarizing");
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      if (!uri) throw new Error("No recording was made. Try again.");
      const result = await api.summarizeRecording(uri, recordingName(uri));
      onProposed((result?.concerns ?? []).map(plain));
    } catch (e) {
      onError(voiceErrorMessage(e));
    } finally {
      setPhase("idle");
    }
  }, [recorder, onProposed, onError]);

  const start = async () => {
    onError("");
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        onError(DENIED);
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      onError("The recording could not start. Try again, or type it out.");
      return;
    }
    recording.current = true;
    setSeconds(0);
    setPhase("recording");
    timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  };

  /* the limit: stop by itself at five minutes and send what was said */
  useEffect(() => {
    if (phase === "recording" && seconds >= MAX_SECONDS) finish();
  }, [phase, seconds, finish]);

  /* leaving the card ends the clock and any recording in progress, sending nothing */
  useEffect(
    () => () => {
      clearInterval(timer.current);
      if (recording.current) recorder.stop().catch(() => {});
    },
    [recorder],
  );

  if (phase === "summarizing") {
    return (
      <View style={styles.listening} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.ink} />
        <Body muted>Listening back and summarizing</Body>
      </View>
    );
  }
  if (phase === "recording") {
    return (
      <View style={styles.listening}>
        <View style={styles.dot} />
        <Text accessibilityLabel={`Recording, ${timeLabel(seconds)}`} style={styles.timer}>
          {timeLabel(seconds)}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Stop recording" onPress={() => void finish()} style={styles.stop}>
          <Ionicons name="stop" size={14} color="#fff" />
          <Text style={styles.stopText}>Stop</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Talk it through" onPress={start} style={styles.mic}>
      <Ionicons name="mic-outline" size={16} color={colors.ink} />
      <Text style={styles.micText}>Talk it through</Text>
    </Pressable>
  );
}

/** The sheet to add, edit and remove concerns, then save them all. */
function Editor({ initial, proposed, onClose, onSaved }) {
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const change = (i, key, value) => setRows((r) => r.map((row, j) => (j === i ? { ...row, [key]: value } : row)));

  const save = async () => {
    const kept = rows.map((r) => ({ title: r.title.trim(), detail: r.detail.trim() })).filter((r) => r.title || r.detail);
    if (kept.some((r) => !r.title || !r.detail)) {
      setError("Give each concern a title and some detail, or remove it.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      onSaved(await api.saveConcerns(kept));
    } catch (e) {
      setError(e.message || "Your concerns could not be saved. Try again.");
      setBusy(false);
    }
  };

  return (
    <SafeAreaView accessibilityViewIsModal accessibilityLabel="What is on your mind" style={styles.sheet}>
      <View style={styles.bar}>
        <Text accessibilityRole="header" style={styles.sheetTitle}>What is on your mind</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onClose} hitSlop={8}>
          <Text style={styles.link}>Cancel</Text>
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.sheetBody}>
        {proposed ? (
          <Body muted>Here is what we heard. Change anything that is off, then save. Nothing is saved until you do.</Body>
        ) : null}
        {rows.length === 0 ? <Body muted>{EMPTY}</Body> : null}
        {rows.map((row, i) => (
          <View key={i} style={styles.row}>
            <View style={styles.rowHead}>
              <Text style={styles.count}>{`Concern ${i + 1}`}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove concern ${i + 1}`}
                onPress={() => setRows((r) => r.filter((_, j) => j !== i))}
                hitSlop={8}
              >
                <Text style={[styles.link, { color: colors.danger }]}>Remove</Text>
              </Pressable>
            </View>
            <TextInput
              accessibilityLabel={`Title ${i + 1}`}
              value={row.title}
              onChangeText={(v) => change(i, "title", v)}
              placeholder="Title"
              placeholderTextColor={colors.muted2}
              maxLength={MAX_TITLE}
              style={styles.input}
            />
            <TextInput
              accessibilityLabel={`Detail ${i + 1}`}
              value={row.detail}
              onChangeText={(v) => change(i, "detail", v)}
              placeholder="What about it?"
              placeholderTextColor={colors.muted2}
              maxLength={MAX_DETAIL}
              multiline
              style={[styles.input, styles.detail]}
            />
          </View>
        ))}
        <Button
          title={rows.length >= MAX_CONCERNS ? `Up to ${MAX_CONCERNS} concerns` : "Add a concern"}
          variant="secondary"
          disabled={rows.length >= MAX_CONCERNS}
          onPress={() => setRows((r) => [...r, { title: "", detail: "" }])}
        />
        <SaveError message={error} />
        <Button title="Save" busy={busy} onPress={save} />
      </ScrollView>
    </SafeAreaView>
  );
}

/** What the student has raised ahead of the meeting: their own saved concerns (GET /me/concerns), an
 *  editor for them and, when the server can transcribe, a microphone that proposes them from speech.
 *  `concerns` is what the portal already holds, shown until the student's own arrive. */
export function ConcernsCard({ concerns: fromPortal = [] }) {
  const [saved, setSaved] = useState(fromPortal.map(plain));
  const [voice, setVoice] = useState(false);
  const [editor, setEditor] = useState(null); // null, or { rows, proposed }
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let live = true;
    api.concerns().then((list) => live && setSaved(list.map(plain)), () => {});
    api.voice().then((v) => live && setVoice(v?.available === true), () => {});
    return () => {
      live = false;
    };
  }, []);

  const proposed = useCallback((list) => {
    setNotice("");
    setEditor({ rows: list, proposed: true });
  }, []);

  return (
    <Card>
      <View style={styles.head}>
        <Eyebrow style={{ flex: 1, marginBottom: 0 }}>What is on your mind</Eyebrow>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit" hitSlop={8} onPress={() => setEditor({ rows: saved, proposed: false })}>
          <Text style={styles.link}>Edit</Text>
        </Pressable>
      </View>
      {saved.length === 0 ? <Body muted>{EMPTY}</Body> : null}
      {saved.map((c, i) => (
        <View key={`${i}-${c.title}`} testID="concern" style={i > 0 && { marginTop: 8 }}>
          <Body style={{ fontSize: 13 }}>
            <Text style={styles.name}>{colons(c.title)}.</Text> {colons(c.detail)}
          </Body>
        </View>
      ))}
      {voice ? (
        <View style={{ marginTop: 12, gap: 6 }}>
          <VoiceRecorder onProposed={proposed} onError={setNotice} />
          <Text style={styles.consent}>{CONSENT}</Text>
        </View>
      ) : null}
      <SaveError message={notice} />
      <Modal visible={editor !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditor(null)}>
        {editor ? (
          <Editor
            initial={editor.rows}
            proposed={editor.proposed}
            onClose={() => setEditor(null)}
            onSaved={(list) => {
              setSaved(list.map(plain));
              setEditor(null);
            }}
          />
        ) : null}
      </Modal>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  name: { fontSize: 14, fontWeight: "600", color: colors.ink },
  link: { fontSize: 13, fontWeight: "600", color: colors.burgundy },
  consent: { fontSize: 11.5, lineHeight: 16, color: colors.muted2 },
  mic: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  micText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  listening: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger },
  timer: { fontSize: 15, fontWeight: "600", color: colors.ink, fontVariant: ["tabular-nums"] },
  stop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginLeft: "auto",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.ink,
  },
  stopText: { fontSize: 13, fontWeight: "600", color: "#fff" },
  sheet: { flex: 1, backgroundColor: colors.canvas },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  sheetTitle: { fontSize: 17, fontWeight: "700", color: colors.ink },
  sheetBody: { padding: 16, gap: 12 },
  row: { gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surface },
  rowHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  count: { fontSize: 11, fontWeight: "600", letterSpacing: 1.2, textTransform: "uppercase", color: colors.muted2 },
  input: {
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  detail: { minHeight: 80, textAlignVertical: "top" },
});
