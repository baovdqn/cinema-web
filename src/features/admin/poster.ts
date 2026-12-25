import { z } from "zod";
import { isReal } from "@/lib/backend-features";

/**
 * Quy tắc poster (chỉ sửa ở đây khi backend có API upload):
 * upload file chỉ khả dụng khi cả `movies` lẫn `admin` còn mock (mock trả data URL dài).
 * Ngược lại nhập "poster key hoặc URL" (backend: VARCHAR(255), không nhận data URL).
 */
export const canUploadPoster = () => !isReal("movies") && !isReal("admin");

export const POSTER_KEY_MAX = 255;

export const posterKeySchema = z
  .string()
  .trim()
  .max(POSTER_KEY_MAX, `Tối đa ${POSTER_KEY_MAX} ký tự`)
  .refine((v) => !/^(data|blob):/i.test(v), "Không dùng data URL, hãy nhập key hoặc URL ảnh");
