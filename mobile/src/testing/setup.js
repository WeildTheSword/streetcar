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
