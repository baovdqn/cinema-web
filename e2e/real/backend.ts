// Gọi thẳng backend thật để chuẩn bị / kiểm tra dữ liệu.
import { expect, type APIRequestContext } from "@playwright/test";
import type { Movie, MovieInput } from "../../src/types/api";

export const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080";

export const uniqueTitle = (label: string) => `E2E ${label} ${Date.now()}`;

export async function createMovie(request: APIRequestContext, input: Partial<MovieInput> & { title: string }) {
  const res = await request.post(`${BACKEND_URL}/movies`, {
    data: { durationMinutes: 110, releaseDate: "2026-12-01", status: "NOW_SHOWING", ...input },
  });
  expect(res.status(), "backend thật phải đang chạy").toBe(201);
  return (await res.json()) as Movie;
}

export async function findByTitle(request: APIRequestContext, title: string) {
  const res = await request.get(`${BACKEND_URL}/movies`);
  return ((await res.json()) as Movie[]).find((m) => m.title === title);
}

/** Backend chỉ soft delete: phim test chuyển sang ENDED để không chiếm trang chủ. */
export async function endMovie(request: APIRequestContext, title: string) {
  const movie = await findByTitle(request, title);
  if (movie) await request.delete(`${BACKEND_URL}/movies/${movie.id}`);
}
