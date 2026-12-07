import * as SecureStore from "expo-secure-store";
import { cleanup } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";

const STORAGE_KEY = "streetcar.session";

export const STUDENT = {
  token: "student-token",
  role: "STUDENT",
  profileId: "morgan",
  displayName: "Morgan Lee",
  initials: "ML",
  subtitle: "Finance + CS · Junior",
  onboarded: true,
  hasCharacter: true,
};

export const ADVISOR = { ...STUDENT, token: "advisor-token", role: "ADVISOR", profileId: "bill" };

export const ALUMNI = {
  ...STUDENT,
  token: "alumni-token",
  role: "ALUMNI",
  profileId: null,
  subtitle: "Tulane alum",
};

/** A fetch response with a JSON body. */
export const json = (body, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

/**
 * Replaces fetch. Each key is "METHOD /path" and each value is a response, or a
 * function returning one (it is given the request's init, so it can read the body).
 * A request no test expected is refused.
 */
export function mockApi(routes) {
  return jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const answer = routes[`${init.method} ${url.replace("http://api.test", "")}`];
    if (!answer) throw new Error(`Unexpected request: ${init.method} ${url}`);
    return typeof answer === "function" ? answer(init) : answer;
  });
}

/** The bodies of the requests a mockApi fetch received for "METHOD /path", parsed. */
export function bodiesSent(fetchMock, method, path) {
  return fetchMock.mock.calls
    .filter(([url, init]) => init.method === method && url === `http://api.test${path}`)
    .map(([, init]) => (init.body ? JSON.parse(init.body) : undefined));
}

/**
 * A redirect loop never settles, so a test that meets one would hang instead of
 * failing. React reports it through console.error; throwing there ends the loop.
 */
function failOnRenderLoop() {
  const report = console.error;
  jest.spyOn(console, "error").mockImplementation((...args) => {
    if (String(args[0]).startsWith("Maximum update depth exceeded")) {
      throw new Error("The app is stuck in a redirect loop.");
    }
    report(...args);
  });
}

/** Opens the real app at `url` with `session` already in the keychain, as on a relaunch. */
export async function renderApp({ session = null, url = "/" } = {}) {
  if (session) await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(session));
  else await SecureStore.deleteItemAsync(STORAGE_KEY);
  failOnRenderLoop();
  return renderRouter("./src/app", { initialUrl: url });
}

/** The session the keychain holds now, or null. */
export async function savedSession() {
  return JSON.parse((await SecureStore.getItemAsync(STORAGE_KEY)) ?? "null");
}

/** Back to real timers after a test that rendered the app under fake ones.
 *  The app is unmounted first, while the fake timers are still in place: on
 *  Node 22 (CI's), unmounting it after the switch leaves the next hook hanging
 *  until it times out. */
export async function backToRealTimers() {
  await cleanup();
  jest.useRealTimers();
}
