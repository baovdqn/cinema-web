// Nguồn phim cho các mock khác (suất chiếu, booking, admin).
// Domain `movies` mock: đọc `db`. Domain `movies` thật: gọi backend (bỏ qua MSW) và cache vào `db.movies`.
import { bypass } from "msw";
import { isReal } from "@/lib/backend-features";
import { env } from "@/lib/env";
import type { Movie } from "@/types/api";
import { generateShowtimesForMovie, movieIdOfShowtime } from "./data";
import { db } from "./db";

/** `null` = backend trả 404; `undefined` = không gọi được (dùng cache). */
async function fetchReal<T>(path: string): Promise<T | null | undefined> {
  try {
    const url = new URL(`${env.apiBaseUrl}${path}`, location.href);
    const res = await fetch(bypass(new Request(url)));
    if (res.status === 404) return null;
    return res.ok ? ((await res.json()) as T) : undefined;
  } catch {
    return undefined;
  }
}

/** Luôn hỏi lại backend (phim có thể vừa được sửa); cache chỉ dùng khi backend không trả lời. */
export async function findMovie(id: number): Promise<Movie | undefined> {
  const cached = () => db.movies.find((m) => m.id === id);
  if (!isReal("movies") || !Number.isInteger(id) || id <= 0) return cached();
  const movie = await fetchReal<Movie>(`/movies/${id}`);
  if (movie === undefined) return cached();
  db.movies = db.movies.filter((m) => m.id !== id);
  if (movie) db.movies.push(movie);
  return movie ?? undefined;
}

export async function listMovies(): Promise<Movie[]> {
  if (isReal("movies")) {
    const movies = await fetchReal<Movie[]>("/movies");
    if (movies) db.movies = movies;
  }
  return db.movies;
}

/** Sinh suất cho phim thật đang chiếu ở lần đầu được hỏi tới. */
function addShowtimes(movie: Movie) {
  if (movie.status !== "NOW_SHOWING" || db.generatedMovieIds.has(movie.id)) return;
  db.generatedMovieIds.add(movie.id);
  db.showtimes.push(...generateShowtimesForMovie(movie));
}

export async function ensureMovieShowtimes(movieId: number) {
  if (!isReal("movies")) return;
  const movie = await findMovie(movieId);
  if (movie) addShowtimes(movie);
}

export async function ensureAllShowtimes(movies?: Movie[]) {
  if (!isReal("movies")) return;
  (movies ?? (await listMovies())).forEach(addShowtimes);
}

export async function findShowtime(id: number) {
  const find = () => db.showtimes.find((s) => s.id === id);
  if (find() || !isReal("movies")) return find();
  await ensureMovieShowtimes(movieIdOfShowtime(id));
  return find();
}
