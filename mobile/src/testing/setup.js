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
