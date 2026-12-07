/**
 * A stand-in for Supabase Auth, FOR TESTS ONLY: CI has no Supabase project, so
 * the e2e backend signs up and in against this instead. It answers the few
 * endpoints the backend calls, in the shapes Supabase uses, and signs its tokens
 * with an ES256 key it makes when it starts and publishes as a JWKS.
 *
 * It is not secure and must never run anywhere real. Users live in memory, and
 * passwords with them.
 *
 * Reads SUPABASE_URL (its own address), SUPABASE_ANON_KEY and, optionally,
 * SUPABASE_SERVICE_ROLE_KEY, the same variables the backend does. Without the
 * last one the admin endpoints the backend gives the seeded people their
 * sign-ins with (SCRUM-181) answer 401.
 */
import { createServer } from "node:http";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";

const MIN_PASSWORD = 6;
const LIFETIME_SECONDS = 3600;
const KEY_ID = "e2e-key";

const origin = process.env.SUPABASE_URL ?? "http://127.0.0.1:9998";
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!anonKey) {
  console.error("fake-supabase: set SUPABASE_ANON_KEY.");
  process.exit(1);
}

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwks = { keys: [{ ...publicKey.export({ format: "jwk" }), kid: KEY_ID, alg: "ES256", use: "sig" }] };

/** Every user, by email: { record, acceptsPassword }. */
const users = new Map();

const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** The same claims as TestTokens.java, plus the user_metadata Supabase also sends. */
function accessToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const signed = [
    encode({ alg: "ES256", kid: KEY_ID, typ: "JWT" }),
    encode({
      sub: user.id,
      iss: `${origin}/auth/v1`,
      aud: "authenticated",
      email: user.email,
      role: "authenticated",
      iat: now,
      exp: now + LIFETIME_SECONDS,
      user_metadata: user.user_metadata,
    }),
  ].join(".");
  const signature = sign("sha256", Buffer.from(signed), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return `${signed}.${signature.toString("base64url")}`;
}

function session(user) {
  return {
    access_token: accessToken(user),
    token_type: "bearer",
    expires_in: LIFETIME_SECONDS,
    refresh_token: randomUUID(),
    user,
  };
}

function refusal(status, errorCode, msg) {
  return [status, { code: status, error_code: errorCode, msg }];
}

function addUser(email, { userMetadata = {}, appMetadata = {}, acceptsPassword }) {
  const record = {
    id: randomUUID(),
    aud: "authenticated",
    role: "authenticated",
    email,
    email_confirmed_at: new Date().toISOString(),
    app_metadata: { provider: "email", providers: ["email"], ...appMetadata },
    user_metadata: userMetadata,
    identities: [{ provider: "email" }],
  };
  users.set(email, { record, acceptsPassword });
  return record;
}

function signUp({ email, password, data }) {
  const address = email?.trim().toLowerCase();
  if (!address?.includes("@")) return refusal(400, "validation_failed", "Unable to validate email address");
  if (users.has(address)) return refusal(422, "user_already_exists", "User already registered");
  if (!password || password.length < MIN_PASSWORD) {
    return refusal(422, "weak_password", "Password should be at least 6 characters.");
  }
  // Email confirmation is off, so signing up signs in.
  const user = addUser(address, { userMetadata: data ?? {}, acceptsPassword: (given) => given === password });
  return [200, session(user)];
}

function signIn({ email, password }) {
  const found = users.get(email?.trim().toLowerCase());
  if (!found?.acceptsPassword(password)) return refusal(400, "invalid_credentials", "Invalid login credentials");
  return [200, session(found.record)];
}

function passwordProblem(password) {
  if (!password || password.length < MIN_PASSWORD) {
    return refusal(422, "weak_password", "Password should be at least 6 characters.");
  }
  return null;
}

function adminCreate({ email, password, app_metadata: appMetadata, user_metadata: userMetadata }) {
  const address = email?.trim().toLowerCase();
  if (!address?.includes("@")) return refusal(400, "validation_failed", "Unable to validate email address");
  if (users.has(address)) return refusal(422, "email_exists", "A user with this email address has already been registered");
  const weak = passwordProblem(password);
  if (weak) return weak;
  const user = addUser(address, { appMetadata, userMetadata, acceptsPassword: (given) => given === password });
  return [200, user];
}

/** Sets a user's email, password and app_metadata, as the admin API's PUT does. */
function adminUpdate(id, { email, password, app_metadata: appMetadata }) {
  const found = [...users.entries()].find(([, { record }]) => record.id === id);
  if (!found) return refusal(404, "user_not_found", "User not found");
  const [oldAddress, entry] = found;
  const address = email?.trim().toLowerCase() ?? oldAddress;
  if (address !== oldAddress && users.has(address)) {
    return refusal(422, "email_exists", "A user with this email address has already been registered");
  }
  if (password !== undefined) {
    const weak = passwordProblem(password);
    if (weak) return weak;
    entry.acceptsPassword = (given) => given === password;
  }
  entry.record.email = address;
  entry.record.app_metadata = { ...entry.record.app_metadata, ...appMetadata };
  users.delete(oldAddress);
  users.set(address, entry);
  return [200, entry.record];
}

function adminList(query) {
  const page = Number(query.get("page") ?? 1);
  const perPage = Number(query.get("per_page") ?? 50);
  const all = [...users.values()].map(({ record }) => record);
  return [200, { users: all.slice((page - 1) * perPage, page * perPage), aud: "authenticated" }];
}

function route(method, url, headers, body) {
  const path = `${method} ${url.pathname}`;
  if (path === "GET /auth/v1/.well-known/jwks.json") return [200, jwks];

  if (url.pathname.startsWith("/auth/v1/admin/")) {
    if (!serviceRoleKey || headers.apikey !== serviceRoleKey || headers.authorization !== `Bearer ${serviceRoleKey}`) {
      return [401, { message: "Invalid API key" }];
    }
    if (path === "POST /auth/v1/admin/users") return adminCreate(body);
    if (path === "GET /auth/v1/admin/users") return adminList(url.searchParams);
    const update = path.match(/^PUT \/auth\/v1\/admin\/users\/([^/]+)$/);
    if (update) return adminUpdate(update[1], body);
    return [404, { message: "Not found" }];
  }

  if (headers.apikey !== anonKey) return [401, { message: "Invalid API key" }];
  if (path === "POST /auth/v1/signup") return signUp(body);
  if (path === "POST /auth/v1/token" && url.searchParams.get("grant_type") === "password") return signIn(body);
  return [404, { message: "Not found" }];
}

const server = createServer(async (request, response) => {
  let status;
  let answer;
  try {
    let text = "";
    for await (const chunk of request) text += chunk;
    [status, answer] = route(request.method, new URL(request.url, origin), request.headers, text ? JSON.parse(text) : {});
  } catch {
    [status, answer] = refusal(400, "bad_json", "Could not read the request");
  }
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(answer));
});

// Loopback only, so nothing outside this machine can reach it.
server.listen(Number(new URL(origin).port), "127.0.0.1");
