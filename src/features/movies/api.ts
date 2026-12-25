import { api } from "@/lib/api-client";
import type { Movie, MovieStatus } from "@/types/api";

export interface MovieQuery {
  status?: MovieStatus;
}

export const moviesApi = {
  // ✅ Backend thật: GET /movies?status= -> MovieResponse[] (lọc phía server, chưa phân trang)
  list: (query: MovieQuery = {}) => api.get<Movie[]>("/movies", { params: query }).then((r) => r.data),
  // ✅ Backend thật: GET /movies/{id}
  detail: (id: string) => api.get<Movie>(`/movies/${id}`).then((r) => r.data),
};
