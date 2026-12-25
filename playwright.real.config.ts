// E2E chế độ hybrid: phim từ backend thật (đang chạy ở BACKEND_URL), phần còn lại mock.
// Chạy: docker compose up (Postgres, Redis) + backend, rồi `npm run test:e2e:real`. Không chạy trong CI.
import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const PORT = 3200;
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080";

export default defineConfig({
  ...base,
  testDir: "./e2e/real",
  testIgnore: [],
  // Dùng chung database backend → chạy tuần tự.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: { ...base.use, baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { NEXT_PUBLIC_API_MOCKING: "enabled", NEXT_PUBLIC_REAL_API: "movies", BACKEND_URL },
  },
});
