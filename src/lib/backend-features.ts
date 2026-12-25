/**
 * Chế độ hybrid: domain nào đã có backend thật thì gọi thật, còn lại do MSW mock.
 * Cấu hình bằng `NEXT_PUBLIC_REAL_API=movies,showtimes` (build-time). Xem docs/integration.md.
 */
export const BACKEND_DOMAINS = ["auth", "movies", "showtimes", "bookings", "admin"] as const;

/** `admin` = API quản trị rạp/phòng/suất chiếu, thống kê, upload. CRUD phim thuộc `movies`. */
export type BackendDomain = (typeof BACKEND_DOMAINS)[number];

export function parseDomains(value: string | undefined): Set<BackendDomain> {
  const names = (value ?? "").split(",").map((s) => s.trim().toLowerCase());
  return new Set(BACKEND_DOMAINS.filter((d) => names.includes(d)));
}

/** `true` nếu domain gọi backend thật. Không bật mock (`NEXT_PUBLIC_API_MOCKING`) thì mọi thứ đều thật. */
export function isReal(domain: BackendDomain): boolean {
  // Viết đúng `process.env.NEXT_PUBLIC_*` để Next inline vào bundle trình duyệt.
  if (process.env.NEXT_PUBLIC_API_MOCKING !== "enabled") return true;
  return parseDomains(process.env.NEXT_PUBLIC_REAL_API).has(domain);
}
