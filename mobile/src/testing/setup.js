// A made-up address, so api.js has a base URL and no test can reach a real API.
process.env.EXPO_PUBLIC_API_URL = "http://api.test";

// The keychain is native code; this stands in for it with one saved value per key.
const mockKeychain = new Map();
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key) => mockKeychain.get(key) ?? null,
  setItemAsync: async (key, value) => {
    mockKeychain.set(key, value);
  },
  deleteItemAsync: async (key) => {
    mockKeychain.delete(key);
  },
}));

// Notifications are native code; this stands in for them, scheduling nothing.
// A test that checks what was scheduled spies on these.
jest.mock("expo-notifications", () => ({
  __esModule: true,
  SchedulableTriggerInputTypes: { DATE: "date" },
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: () => {},
  setNotificationChannelAsync: async () => null,
  getPermissionsAsync: async () => ({ granted: true, status: "granted", canAskAgain: true }),
  requestPermissionsAsync: async () => ({ granted: true, status: "granted", canAskAgain: true }),
  scheduleNotificationAsync: async (request) => request.identifier ?? "reminder",
  cancelScheduledNotificationAsync: async () => {},
}));

// Jest has no GPU: Skia's canvas stands in as plain views, and a shader
// compiles to a stand-in object.
jest.mock("@shopify/react-native-skia", () => {
  const { View } = require("react-native");
  const Pass = ({ children }) => <View>{children}</View>;
  return {
    Canvas: Pass,
    Fill: Pass,
    Group: Pass,
    Path: () => null,
    Circle: () => null,
    Shader: () => null,
    Skia: { RuntimeEffect: { Make: () => ({}) } },
  };
});

// The live chat (SCRUM-196) mounts for every signed-in screen. Its API and its
// stream are stood in by inert fakes so no other test meets a request it did not
// expect; chat.test.js and the other chat tests jest.unmock what they exercise.
jest.mock("../lib/chatApi", () => ({
  MAX_BODY: 4000,
  chatApi: {
    conversations: async () => [],
    open: async () => {
      throw new Error("Chat is not available in this test.");
    },
    messages: async () => [],
    send: async () => {
      throw new Error("Chat is not available in this test.");
    },
    markRead: async () => null,
    unread: async () => ({ count: 0 }),
    contacts: async () => [],
  },
}));
jest.mock("../lib/chatStream", () => ({
  ...jest.requireActual("../lib/chatStream"),
  openStream: () => () => {},
}));

// The microphone is native code (SCRUM-201). This stands in for expo-audio: a recorder that
// "records" to a file, and a permission a test can refuse by overriding requestRecordingPermissionsAsync.
jest.mock("expo-audio", () => {
  const recorder = {
    uri: "file:///cache/Audio/concerns.m4a",
    prepareToRecordAsync: async () => {},
    record: () => {},
    stop: async () => {},
  };
  return {
    __esModule: true,
    AudioQuality: { MAX: 127 },
    IOSOutputFormat: { LINEARPCM: "lpcm" },
    RecordingPresets: {
      HIGH_QUALITY: { extension: ".m4a", sampleRate: 44100, numberOfChannels: 2, bitRate: 128000, android: {}, ios: {}, web: {} },
    },
    useAudioRecorder: () => recorder,
    setAudioModeAsync: async () => {},
    requestRecordingPermissionsAsync: async () => ({ granted: true, status: "granted", canAskAgain: true }),
  };
});
