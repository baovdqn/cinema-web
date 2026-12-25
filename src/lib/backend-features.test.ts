import { afterEach, describe, expect, it, vi } from "vitest";
import { BACKEND_DOMAINS, isReal, parseDomains } from "./backend-features";

afterEach(() => vi.unstubAllEnvs());

describe("backend-features", () => {
  it("parse danh sách, bỏ qua khoảng trắng và tên lạ", () => {
    expect([...parseDomains(" Movies, auth ,xyz,")]).toEqual(["auth", "movies"]);
    expect(parseDomains(undefined).size).toBe(0);
  });

  it("mock bật: chỉ domain được liệt kê là thật", () => {
    vi.stubEnv("NEXT_PUBLIC_API_MOCKING", "enabled");
    vi.stubEnv("NEXT_PUBLIC_REAL_API", "movies");
    expect(isReal("movies")).toBe(true);
    expect(isReal("showtimes")).toBe(false);
  });

  it("mock tắt: mọi domain đều thật", () => {
    vi.stubEnv("NEXT_PUBLIC_API_MOCKING", "disabled");
    vi.stubEnv("NEXT_PUBLIC_REAL_API", "");
    expect(BACKEND_DOMAINS.every(isReal)).toBe(true);
  });
});
