import { api } from "@/lib/api-client";
import type { Movie, MovieStatus } from "@/types/api";

export interface MovieQuery {
  /** Gửi dạng status=A&status=B (serializer chung trong api-client). */
  status?: MovieStatus | MovieStatus[];
}

/** Trang khách chỉ hiện phim còn bán vé; phim ENDED (kể cả sau khi "Ngừng chiếu") chỉ thấy ở admin. */
export const PUBLIC_MOVIE_STATUSES: MovieStatus[] = ["NOW_SHOWING", "COMING_SOON"];

export const moviesApi = {
  // ✅ Backend thật: GET /movies?status= -> MovieResponse[] (lọc phía server, chưa phân trang)
  list: (query: MovieQuery = {}) => api.get<Movie[]>("/movies", { params: query }).then((r) => r.data),
  // ✅ Backend thật: GET /movies/{id}
  detail: (id: string) => api.get<Movie>(`/movies/${id}`).then((r) => r.data),
};
