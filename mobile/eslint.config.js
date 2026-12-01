// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

const jestGlobals = ["jest", "describe", "test", "expect", "beforeEach", "afterEach"];

module.exports = defineConfig([
  expoConfig,
  { ignores: ["dist/*", ".expo/*"] },
  {
    files: ["src/__tests__/**", "src/testing/**"],
    languageOptions: { globals: Object.fromEntries(jestGlobals.map((name) => [name, "readonly"])) },
  },
]);
