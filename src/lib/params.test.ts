import { describe, expect, it } from "vitest";
import { api } from "./api-client";
import { serializeParams } from "./params";

describe("serializeParams", () => {
  it("mảng thành key lặp lại, không có []", () => {
    expect(serializeParams({ status: ["NOW_SHOWING", "ENDED"] })).toBe("status=NOW_SHOWING&status=ENDED");
  });

  it("bỏ undefined/null, giữ 0 và false, encode ký tự đặc biệt", () => {
    expect(serializeParams({ a: undefined, b: null, c: 0, d: false, q: "a&b c", e: [] })).toBe(
      "c=0&d=false&q=a%26b+c",
    );
  });

  it("áp dụng cho axios instance dùng chung", () => {
    expect(api.getUri({ url: "/movies", params: { status: ["A", "B"] } })).toBe("/api/movies?status=A&status=B");
  });
});
