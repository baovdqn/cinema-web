import { AxiosError, type AxiosResponse } from "axios";
import { describe, expect, it } from "vitest";
import { getErrorMessage, getFieldErrors } from "./api-client";

const axiosError = (data: unknown) =>
  new AxiosError("Request failed", "ERR_BAD_REQUEST", undefined, undefined, { status: 400, data } as AxiosResponse);

describe("getFieldErrors", () => {
  it("lấy errors từ ErrorResponse của backend", () => {
    const error = axiosError({ status: 400, message: "Sai", errors: { title: "Tên phim không được để trống" } });
    expect(getFieldErrors(error)).toEqual({ title: "Tên phim không được để trống" });
    expect(getErrorMessage(error)).toBe("Sai");
  });

  it("trả {} khi không có errors hoặc không phải lỗi axios", () => {
    expect(getFieldErrors(axiosError({ status: 404, message: "x" }))).toEqual({});
    expect(getFieldErrors(new Error("x"))).toEqual({});
    expect(getFieldErrors(undefined)).toEqual({});
  });
});
