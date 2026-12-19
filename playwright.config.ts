import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3927";

export default defineConfig({
  testDir: "./tests/ui",
  use: { baseURL, reducedMotion: "reduce" },
  webServer: {
    command: "npm start -- --hostname 127.0.0.1 --port 3927",
    url: baseURL + "/studio",
    env: { BLOB_READ_WRITE_TOKEN: "" },
  },
});
