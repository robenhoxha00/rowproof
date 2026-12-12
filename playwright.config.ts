import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4193/rowproof/";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 30000 },
  use: { baseURL, viewport: { width: 1024, height: 768 } },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
  ],
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4193 --strictPort",
    url: baseURL,
  },
});
