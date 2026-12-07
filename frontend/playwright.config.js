import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the full stack: the Spring Boot API on :8080 and the
 * Vite dev server on :5173, which is one of the two origins CorsConfig allows.
 *
 * The backend runs on an in-memory H2 database and signs in against a fake
 * Supabase Auth on :9998, with made-up keys, so an e2e run never touches Supabase
 * or the local H2 file under backend/data.
 */
const E2E_ENV = {
  SUPABASE_URL: "http://127.0.0.1:9998",
  SUPABASE_ANON_KEY: "e2e-only-anon-key",
  // Lets the backend give the seeded directory people their sign-ins, as on Render.
  SUPABASE_SERVICE_ROLE_KEY: "e2e-only-service-role-key",
  DB_URL: "jdbc:h2:mem:e2e;DB_CLOSE_DELAY=-1",
  DB_USERNAME: "sa",
  DB_PASSWORD: "",
};

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/support/accounts-ready.mjs",
  // The demo's onboarding state lives in one backend's memory and is shared by
  // every student account, so the specs run one at a time against it.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // First, because the backend reads its JWKS to check tokens and gives the
      // seeded directory people their Supabase users as it starts.
      command: "node e2e/support/fake-supabase.mjs",
      env: E2E_ENV,
      url: "http://127.0.0.1:9998/auth/v1/.well-known/jwks.json",
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: "./mvnw -q spring-boot:run",
      cwd: "../backend",
      env: E2E_ENV,
      // /courses needs a JWT, so a running API answers 401. Playwright counts any
      // 2xx-403 status as ready, which makes that 401 the readiness signal.
      url: "http://127.0.0.1:8080/courses",
      reuseExistingServer: !process.env.CI,
      // A cold Maven start downloads dependencies and compiles before it listens.
      timeout: 300_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      command: "npm run dev -- --port 5173 --strictPort",
      url: "http://localhost:5173",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
