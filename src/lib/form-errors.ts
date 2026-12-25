import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { getFieldErrors } from "./api-client";

/** Gắn lỗi validation của backend (`errors: { field: message }`) vào đúng ô input. */
export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
) {
  const errors = getFieldErrors(error);
  for (const field of fields) {
    if (errors[field]) setError(field, { type: "server", message: errors[field] }, { shouldFocus: true });
  }
}
