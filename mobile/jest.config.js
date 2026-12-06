module.exports = {
  preset: "jest-expo",
  setupFiles: ["./src/testing/setup.js"],
  setupFilesAfterEnv: ["./src/testing/still.js"],
  restoreMocks: true,
  // The first test compiles the whole app, which takes a while on a cold cache.
  testTimeout: 30_000,
  moduleNameMapper: {
    // npm nests expo-asset under expo. Metro looks there for it; Jest has to be told.
    "^expo-asset$": require.resolve("expo-asset", { paths: [require.resolve("expo/package.json")] }),
  },
};
