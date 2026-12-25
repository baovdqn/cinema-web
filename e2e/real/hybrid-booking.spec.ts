import { expect, test } from "@playwright/test";
import { holdSeats, login, pickSeats, selectOutcome } from "../helpers";
import { createMovie, endMovie, uniqueTitle } from "./backend";

const title = uniqueTitle("Booking");

test.afterAll(async ({ request }) => {
  await endMovie(request, title);
});

test("hybrid: phim thật -> suất/ghế mock -> giữ -> thanh toán -> vé QR", async ({ page, request }) => {
  const movie = await createMovie(request, { title });
  await login(page);
  await expect(page).toHaveURL("/");

  await page.getByRole("link", { name: new RegExp(title) }).first().click();
  await expect(page).toHaveURL(`/movies/${movie.id}`);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  await page.getByRole("tablist", { name: "Chọn ngày" }).getByRole("tab").nth(1).click();
  await page.locator('a[href$="/seats"]').first().click();
  await expect(page.getByText("Màn hình")).toBeVisible();

  // Id suất chứa movieId: reload (mất state mock) vẫn mở lại được đúng suất.
  await page.reload();
  await expect(page.getByText("Màn hình")).toBeVisible();

  await pickSeats(page, 2);
  await holdSeats(page);
  await expect(page).toHaveURL(/\/checkout\/\d+/);
  await expect(page.getByText(title)).toBeVisible();

  await selectOutcome(page, "success");
  await page.getByRole("button", { name: "Thanh toán", exact: true }).click();
  await expect(page.locator("li svg")).toHaveCount(2);

  // <title> do server lấy từ backend thật (generateMetadata).
  await page.goto(`/movies/${movie.id}`);
  await expect(page).toHaveTitle(new RegExp(title));
});
