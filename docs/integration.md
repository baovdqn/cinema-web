# Tích hợp backend từng bước (chế độ hybrid)

Backend làm xong phần nào thì FE chuyển phần đó sang gọi thật, phần còn lại vẫn mock.

## Cấu hình

| `NEXT_PUBLIC_API_MOCKING` | `NEXT_PUBLIC_REAL_API` | Kết quả |
|---|---|---|
| `enabled` | _(rỗng)_ | Mock toàn bộ, không cần backend (e2e mặc định, CI) |
| `enabled` | `movies` | **Hybrid** (mặc định trong `.env.example`) |
| `disabled` | bất kỳ | Mọi request đi tới backend thật |

Cả hai là biến build-time: đổi giá trị phải restart `npm run dev` (hoặc build lại).

| Domain | Handler mock | Endpoint |
|---|---|---|
| `auth` | `handlers/auth.ts` | `/auth/*` |
| `movies` ✅ thật | `handlers/movies.ts` | `/movies*` (gồm CRUD của admin) |
| `showtimes` | `handlers/showtimes.ts` | `/showtimes*` |
| `bookings` | `handlers/bookings.ts` | `/bookings*` |
| `admin` | `handlers/admin.ts` | `/admin/*` (stats, upload, rạp, phòng, suất chiếu) |

`isReal(domain)` ở `src/lib/backend-features.ts`; MSW chỉ đăng ký handler của domain chưa thật (`src/mocks/handlers/index.ts`),
request còn lại đi qua proxy `/api` → `BACKEND_URL`.

## Mock dùng dữ liệu thật thế nào (`src/mocks/movie-source.ts`)
Khi `movies` là thật:
- Không seed phim/suất mock. Handler cần phim (booking, suất chiếu, admin) gọi backend bằng `bypass()` và cache vào `db.movies`.
- Suất chiếu sinh lười cho phim `NOW_SHOWING`: cùng rạp/phòng, 7 ngày tới, 6 suất/ngày/phim. Id suất chứa `movieId`
  nên reload trang vẫn mở được. Hạn chế: phim có id đồng dư mod 5 trùng khung giờ phòng.
- Booking, vé, trạng thái ghế vẫn nằm trong bộ nhớ trang: reload là mất.

## Nguyên tắc
1. **Mock phải giống backend thật**: cùng path, method, status code, dạng body lỗi, quy tắc validation. Backend đổi thì sửa mock cùng commit.
2. Body lỗi: `{ status, error, message, timestamp, errors? }` (`ApiError`). Lỗi theo field dùng `applyFieldErrors()`.
3. Chỉ component → hook → `features/*/api.ts`; tích hợp không được làm component biết đang mock hay thật
   (ngoại lệ có chủ đích: `features/admin/poster.ts`).

## Thứ tự chuyển domain
Mock của domain sau đọc dữ liệu của domain trước, nên chuyển theo chuỗi `movies → showtimes → auth → bookings → admin`.
Lưu ý:
- `auth` thật thì token không còn là `mock-token-<id>`: các handler mock còn lại (`bookings`, `admin`) sẽ trả 401.
  Phải chuyển chúng cùng lúc, hoặc sửa `authUser()` trong `mocks/utils.ts` để đọc JWT thật.
- `showtimes` thật mà `bookings` mock: `bookings.ts` đang tìm suất/ghế trong `db`, cần thêm nguồn thật
  (giống `movie-source.ts`) hoặc chuyển cùng lúc.

## Checklist chung cho mỗi domain
1. Đọc code backend (controller, DTO, `GlobalExceptionHandler`) và Swagger `http://localhost:8080/v1/api-docs`.
2. So DTO với `src/types/api.ts` (tên field, kiểu id, enum, thời gian ISO UTC, tiền số nguyên).
3. So path/method/query/header với `features/<domain>/api.ts`; bỏ `// TODO: khớp endpoint với backend`.
4. So mã lỗi (400/401/403/404/409) và body lỗi; thử bằng `curl` cả trường hợp sai.
5. Sửa mock handler cho giống hệt.
6. Thêm domain vào `NEXT_PUBLIC_REAL_API` (`.env.example`, `.env.local`, `playwright.real.config.ts`).
7. Cập nhật bảng ở `docs/backend-contract.md` và `PLAN.md`.
8. Test: `npm test` (thêm unit test cho mapping mới) → `npm run test:e2e` (mock toàn bộ) →
   `npm run test:e2e:real` (thêm spec trong `e2e/real/`).

## Riêng từng domain

### showtimes (backend: Catalog)
- [ ] `GET /showtimes?movieId=&date=` — `date` hiểu theo giờ `Asia/Ho_Chi_Minh`? Có lồng `cinema`, `room` như type `Showtime`?
- [ ] `GET /showtimes/{id}`, `GET /showtimes/{id}/seats` — ghế trả `status` chuỗi `AVAILABLE|HELD|SOLD` (DB đang 0/1 + Redis), kèm `seatType`, `price`, `seatId`.
- [ ] Trả DTO, không trả entity (quan hệ LAZY sẽ lỗi khi serialize).
- [ ] Cần dữ liệu rạp/phòng/ghế/suất trong DB (seed hoặc API admin).

### auth (Identity/JWT)
- [ ] `POST /auth/register|login` trả `{ accessToken, user: { id, email, fullName, role } }`; `GET /auth/me`.
- [ ] Sai mật khẩu 401, email trùng 409, validation 400 với `errors` (form đã hiển thị theo field).
- [ ] Token hết hạn → 401 (FE tự logout). Có refresh token không?
- [ ] Spring Security bảo vệ `POST/PUT/DELETE /movies` bằng role `ADMIN` (401/403 đúng dạng `ErrorResponse`).

### bookings (Booking core)
- [ ] Header `Idempotency-Key` cho `POST /bookings` và `/pay`; gọi lại cùng key trả cùng kết quả.
- [ ] 409 giữ ghế kèm `conflictedSeatIds` hoặc `activeBooking`.
- [ ] `expiresAt`, các trạng thái, 202 `PAYING`, lý do từ chối thẻ (mock dùng header `X-Payment-Message`).
- [ ] Booking kèm tóm tắt `movie`, `showtime`; `GET /bookings/me`, `/bookings/{id}/tickets`.
- [ ] Bỏ ô "Kết quả giả lập" và tham số `outcome` khi thanh toán thật.

### admin (Admin catalog)
- [ ] CRUD rạp, phòng (sinh ghế từ layout), suất chiếu (409 trùng giờ), stats — hoặc path khác `/admin/*`.
- [ ] Upload poster → `posterKey` ≤ 255 ký tự; sửa `canUploadPoster()` trong `features/admin/poster.ts`; đặt `NEXT_PUBLIC_ASSET_BASE_URL`.

## Chạy e2e với backend thật
```bash
# repo backend
docker compose up -d && ./mvnw spring-boot:run
# repo này
npm run test:e2e:real          # BACKEND_URL mặc định http://localhost:8080, dev server :3200
```
Test tạo phim tên `E2E ...` rồi chuyển chúng sang `ENDED` (backend chỉ soft delete nên bản ghi vẫn còn — dùng DB dev).
Không chạy trong CI.
