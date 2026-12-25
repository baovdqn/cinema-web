/**
 * Query string cho backend Spring: mảng thành key lặp lại (`status=A&status=B`).
 * Mặc định của axios là `status[]=A`, backend trả 400.
 */
export function serializeParams(params: unknown): string {
  if (params instanceof URLSearchParams) return params.toString();
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries((params ?? {}) as Record<string, unknown>)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item === undefined || item === null) continue;
      search.append(key, item instanceof Date ? item.toISOString() : String(item));
    }
  }
  return search.toString();
}
