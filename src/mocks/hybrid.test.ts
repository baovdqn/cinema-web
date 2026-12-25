import { afterEach, describe, expect, it, vi } from "vitest";
import { generateShowtimesForMovie, movieIdOfShowtime } from "./data";

afterEach(() => vi.unstubAllEnvs());

describe("suất chiếu cho phim thật", () => {
  const now = Date.parse("2026-12-25T03:00:00Z");
  const movie = { id: 42, durationMinutes: 120 };

  it("cố định theo movieId, 6 suất/ngày trong 7 ngày, id giải ngược ra phim", () => {
    const list = generateShowtimesForMovie(movie, now);
    expect(list).toEqual(generateShowtimesForMovie(movie, now));
    expect(list).toHaveLength(42);
    expect(new Set(list.map((s) => s.id)).size).toBe(42);
    expect(list.every((s) => movieIdOfShowtime(s.id) === 42)).toBe(true);
  });

  it("id giữ nguyên khi sang ngày mới", () => {
    const today = new Map(generateShowtimesForMovie(movie, now).map((s) => [s.id, s.startTime]));
    const tomorrow = generateShowtimesForMovie(movie, now + 86_400_000);
    const shared = tomorrow.filter((s) => today.has(s.id));
    expect(shared).toHaveLength(36);
    expect(shared.every((s) => today.get(s.id) === s.startTime)).toBe(true);
  });
});

describe("mockedHandlers", () => {
  async function paths(real: string) {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_API_MOCKING", "enabled");
    vi.stubEnv("NEXT_PUBLIC_REAL_API", real);
    const { mockedHandlers } = await import("./handlers");
    return mockedHandlers().map((h) => String((h as { info: { path?: unknown } }).info.path));
  }

  it("không chặn endpoint của domain thật", async () => {
    expect(await paths("")).toContain("/api/movies");
    const hybrid = await paths("movies");
    expect(hybrid.some((p) => p.startsWith("/api/movies"))).toBe(false);
    expect(hybrid).toContain("/api/showtimes");
  });
});
