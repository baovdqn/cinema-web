// Mock CRUD /movies — phải giống hệt backend thật (MovieController + GlobalExceptionHandler):
// không auth, lọc `status` lặp key hoặc phân tách bằng dấu phẩy, DELETE = soft delete sang ENDED.
import { http, HttpResponse } from "msw";
import { env } from "@/lib/env";
import type { Movie, MovieStatus } from "@/types/api";
import { db } from "../db";
import { errorResponse, readDelay } from "../utils";

const base = env.apiBaseUrl;
const STATUSES: MovieStatus[] = ["COMING_SOON", "NOW_SHOWING", "ENDED"];
const isStatus = (v: unknown): v is MovieStatus => STATUSES.includes(v as MovieStatus);

type Body = Partial<Record<"title" | "durationMinutes" | "releaseDate" | "posterKey" | "status", unknown>>;

/** Body lỗi mặc định của Spring (JSON hỏng, sai kiểu/enum/ngày): không qua GlobalExceptionHandler. */
function springError(status: number, error: string, path: string) {
  return HttpResponse.json({ timestamp: new Date().toISOString(), status, error, path }, { status });
}

const typeMismatch = (name: string, value: string) =>
  errorResponse(400, `Giá trị không hợp lệ cho tham số '${name}': ${value}`);

const notFound = (id: number) => errorResponse(404, `Movie not found with id: ${id}`);

function parseId(raw: unknown) {
  return /^\d+$/.test(String(raw)) ? Number(raw) : null;
}

type MovieData = Pick<Movie, "title" | "durationMinutes" | "releaseDate" | "posterKey"> & { status: MovieStatus | null };
type ReadResult = { data: MovieData; error?: never } | { data?: never; error: Response };

/** Đọc + validate body POST/PUT. Trả về response lỗi hoặc dữ liệu đã kiểm tra. */
async function readMovie(request: Request, { requireStatus }: { requireStatus: boolean }): Promise<ReadResult> {
  const path = new URL(request.url).pathname.replace(/^\/api/, "");
  const badRequest = () => ({ error: springError(400, "Bad Request", path) });
  const b = (await request.json().catch(() => null)) as Body | null;
  if (!b || typeof b !== "object") return badRequest();

  const { title, durationMinutes, releaseDate, posterKey = null, status = null } = b;
  if (releaseDate != null && !/^\d{4}-\d{2}-\d{2}$/.test(String(releaseDate))) return badRequest();
  if (status !== null && !isStatus(status)) return badRequest();
  if (durationMinutes != null && typeof durationMinutes !== "number") return badRequest();

  const errors: Record<string, string> = {};
  if (typeof title !== "string" || !title.trim()) errors.title = "Tên phim không được để trống";
  if (durationMinutes == null) errors.durationMinutes = "Thời lượng không được để trống";
  else if ((durationMinutes as number) < 1) errors.durationMinutes = "Thời lượng phải lớn hơn 0 phút";
  if (releaseDate == null) errors.releaseDate = "Ngày phát hành không được để trống";
  if (requireStatus && status === null) errors.status = "Trạng thái phim không được để trống";
  if (Object.keys(errors).length) return { error: errorResponse(400, "Dữ liệu đầu vào không hợp lệ", { errors }) };

  // Cột VARCHAR(255): backend trả 500. Ngoại lệ duy nhất của mock: data URL từ upload poster mock.
  const tooLong = (v: unknown) => typeof v === "string" && v.length > 255 && !v.startsWith("data:");
  if (tooLong(title) || tooLong(posterKey)) return { error: springError(500, "Internal Server Error", path) };

  return {
    data: {
      title: title as string,
      durationMinutes: durationMinutes as number,
      releaseDate: releaseDate as string,
      posterKey: posterKey as string | null,
      status: status as MovieStatus | null,
    },
  };
}

export const movieHandlers = [
  http.get(`${base}/movies`, async ({ request }) => {
    await readDelay();
    const status = new URL(request.url).searchParams
      .getAll("status")
      .flatMap((s) => s.split(","))
      .filter(Boolean);
    const invalid = status.find((s) => !isStatus(s));
    if (invalid) return typeMismatch("status", invalid);
    return HttpResponse.json(status.length ? db.movies.filter((m) => status.includes(m.status)) : db.movies);
  }),

  http.get(`${base}/movies/:id`, async ({ params }) => {
    await readDelay();
    const id = parseId(params.id);
    if (id === null) return typeMismatch("id", String(params.id));
    const movie = db.movies.find((m) => m.id === id);
    return movie ? HttpResponse.json(movie) : notFound(id);
  }),

  http.post(`${base}/movies`, async ({ request }) => {
    await readDelay();
    const { data, error } = await readMovie(request, { requireStatus: false });
    if (!data) return error;
    const now = new Date().toISOString();
    const movie: Movie = {
      ...data,
      status: data.status ?? "COMING_SOON",
      id: db.nextMovieId++,
      createdAt: now,
      updatedAt: now,
    };
    db.movies.push(movie);
    return HttpResponse.json(movie, { status: 201 });
  }),

  http.put(`${base}/movies/:id`, async ({ request, params }) => {
    await readDelay();
    const id = parseId(params.id);
    if (id === null) return typeMismatch("id", String(params.id));
    const { data, error } = await readMovie(request, { requireStatus: true });
    if (!data) return error;
    const movie = db.movies.find((m) => m.id === id);
    if (!movie) return notFound(id);
    Object.assign(movie, data, { updatedAt: new Date().toISOString() });
    return HttpResponse.json(movie);
  }),

  http.delete(`${base}/movies/:id`, async ({ params }) => {
    await readDelay();
    const id = parseId(params.id);
    if (id === null) return typeMismatch("id", String(params.id));
    const movie = db.movies.find((m) => m.id === id);
    if (!movie) return notFound(id);
    Object.assign(movie, { status: "ENDED", updatedAt: new Date().toISOString() });
    return new HttpResponse(null, { status: 204 });
  }),
];
