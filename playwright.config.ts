import { defineConfig, devices } from "@playwright/test";

// A pretend microphone, so that the recording can be tested as well.
const sound = ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"];
const launchOptions = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ["--no-sandbox", ...sound] } : { args: sound };
const start = (port: number) => ({ command: `npx next start -p ${port}`, url: `http://127.0.0.1:${port}/api/status`, reuseExistingServer: false });

// Run "npm run build" first. One copy of the app talks to the stand-in AI, the other has no key.
export default defineConfig({
  testDir: "e2e",
  workers: 2,
  timeout: 30_000,
  reporter: [["list"]],
  use: { launchOptions, permissions: ["clipboard-read", "clipboard-write", "microphone"], trace: "retain-on-failure" },
  projects: [
    { name: "ai", testMatch: ["ai.spec.ts", "media.spec.ts"], use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:4011" } },
    { name: "desktop", testMatch: ["app.spec.ts", "link.spec.ts", "file.spec.ts", "agree.spec.ts", "more.spec.ts"], use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:4012" } },
    { name: "phone", testMatch: ["app.spec.ts", "link.spec.ts", "file.spec.ts", "agree.spec.ts", "more.spec.ts"], use: { ...devices["Pixel 7"], baseURL: "http://127.0.0.1:4012" } },
  ],
  webServer: [
    { command: "node e2e/mock-gemini.mjs", url: "http://127.0.0.1:4010/last" },
    { ...start(4011), env: { GEMINI_API_KEY: "test-key", GEMINI_BASE_URL: "http://127.0.0.1:4010", GEMINI_TIMEOUT_MS: "1500" } },
    { ...start(4012), env: { GEMINI_API_KEY: "" } },
  ],
});
