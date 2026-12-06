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
    Text: () => null,
    Picture: () => null,
    Image: () => null,
    createPicture: () => ({}),
    PaintStyle: {},
    StrokeCap: {},
    StrokeJoin: {},
    BlendMode: {},
    TileMode: {},
    ColorChannel: {},
    matchFont: () => ({ getTextWidth: () => 0 }),
    Shader: () => null,
    Skia: {
      RuntimeEffect: { Make: () => ({}) },
      XYWHRect: (x, y, width, height) => ({ x, y, width, height }),
    },
  };
});
