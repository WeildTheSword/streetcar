import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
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
const CONSENT = "Your recording is sent to a transcription service to be written out and summarized. It is not kept.";
const EMPTY_ROW = { title: "", detail: "" };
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
          {`Recording ${timeLabel(seconds)} of ${timeLabel(MAX_SECONDS)}`}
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

/** One concern being edited: its title with a way to remove it, then its detail. */
function ConcernRow({ index, row, onChange, onRemove }) {
  const n = index + 1;
  return (
    <View style={styles.row}>
      <View style={styles.rowHead}>
        <TextInput
          accessibilityLabel={`Concern ${n} title`}
          value={row.title}
          onChangeText={(title) => onChange({ ...row, title })}
          placeholder="A few words"
          placeholderTextColor={colors.muted2}
          maxLength={MAX_TITLE}
          style={[styles.input, styles.title]}
        />
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove concern ${n}`} onPress={onRemove} style={styles.remove}>
          <Ionicons name="close" size={20} color={colors.muted2} />
        </Pressable>
      </View>
      <TextInput
        accessibilityLabel={`Concern ${n} detail`}
        value={row.detail}
        onChangeText={(detail) => onChange({ ...row, detail })}
        placeholder="What is on your mind about it"
        placeholderTextColor={colors.muted2}
        maxLength={MAX_DETAIL}
        multiline
        style={[styles.input, styles.detail]}
      />
    </View>
  );
}

/** On your mind (S18, S21), after the web's ConcernsCard: what the student has raised ahead of the
 *  meeting (GET /me/concerns), edited in the card itself, and, when the server can transcribe, a
 *  microphone that proposes them from speech. `concerns` is what the portal already holds, shown until
 *  the student's own arrive. */
export function ConcernsCard({ concerns: fromPortal = [] }) {
  const [saved, setSaved] = useState(fromPortal.map(plain));
  const [voice, setVoice] = useState(false);
  /* the rows being edited, or null while the card only shows them */
  const [draft, setDraft] = useState(null);
  const [heard, setHeard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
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
    setError("");
    setDraft(list.slice(0, MAX_CONCERNS));
    setHeard(true);
  }, []);

  const edit = () => {
    setError("");
    setHeard(false);
    setDraft(saved.length > 0 ? saved.map(plain) : [EMPTY_ROW]);
  };

  const cancel = () => {
    setDraft(null);
    setHeard(false);
    setError("");
  };

  const save = async () => {
    const rows = draft.map((r) => ({ title: r.title.trim(), detail: r.detail.trim() })).filter((r) => r.title || r.detail);
    if (rows.some((r) => !r.title || !r.detail)) {
      setError("Each concern needs a title and a detail.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const stored = await api.saveConcerns(rows);
      setSaved((Array.isArray(stored) ? stored : rows).map(plain));
      setDraft(null);
      setHeard(false);
    } catch (e) {
      setError(e?.message || "Unable to save your concerns. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <View style={styles.head}>
        <Eyebrow style={{ flex: 1, marginBottom: 0 }}>On your mind</Eyebrow>
        {draft === null ? (
          <Pressable accessibilityRole="button" accessibilityLabel={saved.length > 0 ? "Edit" : "Type it out"} onPress={edit} style={styles.headButton}>
            <Text style={styles.link}>{saved.length > 0 ? "Edit" : "Type it out"}</Text>
          </Pressable>
        ) : null}
      </View>
      {draft === null ? (
        <>
          {saved.length === 0 ? <Body muted>{EMPTY}</Body> : null}
          {saved.map((c, i) => (
            <View key={`${i}-${c.title}`} testID="concern" style={i > 0 && styles.divided}>
              <Body style={{ fontSize: 14 }}>
                <Text style={styles.name}>{colons(c.title)}.</Text> {colons(c.detail)}
              </Body>
            </View>
          ))}
        </>
      ) : (
        <View accessibilityLabel="Edit your concerns" style={styles.editor}>
          {heard ? <Body muted>Here is what we heard. Change anything, then save.</Body> : null}
          {draft.map((row, i) => (
            <ConcernRow
              key={i}
              index={i}
              row={row}
              onChange={(next) => setDraft((rows) => rows.map((r, k) => (k === i ? next : r)))}
              onRemove={() => setDraft((rows) => rows.filter((_, k) => k !== i))}
            />
          ))}
          <View style={styles.editorButtons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={draft.length >= MAX_CONCERNS ? `${MAX_CONCERNS} is the most` : "Add a concern"}
              accessibilityState={{ disabled: draft.length >= MAX_CONCERNS }}
              disabled={draft.length >= MAX_CONCERNS}
              onPress={() => setDraft((rows) => [...rows, EMPTY_ROW])}
              style={[styles.add, draft.length >= MAX_CONCERNS && { opacity: 0.5 }]}
            >
              <Ionicons name="add" size={16} color={colors.burgundy} />
              <Text style={styles.link}>{draft.length >= MAX_CONCERNS ? `${MAX_CONCERNS} is the most` : "Add a concern"}</Text>
            </Pressable>
            <Button title="Cancel" variant="secondary" disabled={saving} onPress={cancel} style={styles.formButton} />
            <Button title="Save" busy={saving} onPress={save} style={styles.formButton} />
          </View>
          <SaveError message={error} />
        </View>
      )}
      {voice ? (
        <View style={{ marginTop: 12, gap: 6 }}>
          <VoiceRecorder onProposed={proposed} onError={setNotice} />
          <Text style={styles.consent}>{CONSENT}</Text>
        </View>
      ) : null}
      <SaveError message={notice} />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  headButton: { minHeight: 44, minWidth: 44, alignItems: "flex-end", justifyContent: "center" },
  name: { fontSize: 15, fontWeight: "600", color: colors.ink },
  divided: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.hairline },
  link: { fontSize: 14, fontWeight: "600", color: colors.burgundy },
  consent: { fontSize: 11.5, lineHeight: 16, color: colors.muted2 },
  mic: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  micText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  listening: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger },
  timer: { flexShrink: 1, fontSize: 15, fontWeight: "600", color: colors.ink, fontVariant: ["tabular-nums"] },
  stop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginLeft: "auto",
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.ink,
  },
  stopText: { fontSize: 13, fontWeight: "600", color: "#fff" },
  editor: { gap: 12, marginTop: 4 },
  row: { gap: 8 },
  rowHead: { flexDirection: "row", alignItems: "center", gap: 4 },
  remove: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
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
  title: { flex: 1, fontWeight: "600" },
  detail: { minHeight: 72, textAlignVertical: "top" },
  editorButtons: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end", gap: 10 },
  add: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, marginRight: "auto" },
  formButton: { minHeight: 44, minWidth: 88, flexShrink: 0 },
});
