import { expect, test, type Page } from "@playwright/test";
import { ADMIN, login } from "../helpers";
import { createMovie, endMovie, findByTitle, uniqueTitle } from "./backend";

const titles: string[] = [];
const newTitle = (label: string) => {
  const title = uniqueTitle(label);
  titles.push(title, `${title} (sửa)`);
  return title;
};

test.afterAll(async ({ request }) => {
  for (const title of titles) await endMovie(request, title);
});

async function openAdminMovies(page: Page) {
  await login(page, ADMIN);
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: /^Q/ }).click();
  await page.getByRole("menuitem", { name: "Quản trị" }).click();
  await page.locator('a[href="/admin/movies"]').click();
  await expect(page).toHaveURL("/admin/movies");
}

test("trang chủ hiển thị phim từ backend thật", async ({ page, request }) => {
  const title = newTitle("Home");
  await createMovie(request, { title });
  const filtered = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/movies");

  await page.goto("/");
  expect((await filtered).status()).toBe(200);
  await expect(page.getByRole("link", { name: new RegExp(title) }).first()).toBeVisible();
});

test("admin: thêm -> sửa -> ngừng chiếu, dữ liệu nằm ở backend", async ({ page, request }) => {
  const title = newTitle("Admin");
  await openAdminMovies(page);

  await page.getByRole("button", { name: "Thêm phim" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Poster", { exact: true })).toHaveCount(0); // không upload file khi phim thật
  await dialog.getByLabel("Tên phim").fill(title);
  await dialog.getByLabel("Thời lượng (phút)").fill("99");
  await dialog.getByLabel("Ngày khởi chiếu").fill("2026-12-20");
  await dialog.getByLabel("Poster key hoặc URL ảnh").fill("posters/e2e.jpg");
  await dialog.getByRole("button", { name: "Thêm phim" }).click();
  await expect(dialog).toBeHidden();
  expect(await findByTitle(request, title)).toMatchObject({
    durationMinutes: 99,
    releaseDate: "2026-12-20",
    posterKey: "posters/e2e.jpg",
    status: "COMING_SOON",
  });

  const row = page.getByRole("row").filter({ hasText: title });
  await row.getByRole("button", { name: "Sửa" }).click();
  await dialog.getByLabel("Tên phim").fill(`${title} (sửa)`);
  await dialog.getByLabel("Trạng thái").selectOption("NOW_SHOWING");
  await dialog.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(dialog).toBeHidden();
  expect(await findByTitle(request, `${title} (sửa)`)).toMatchObject({ status: "NOW_SHOWING" });

  await row.getByRole("button", { name: "Ngừng chiếu" }).click();
  await expect(dialog).toContainText("Đã kết thúc");
  await dialog.getByRole("button", { name: "Ngừng chiếu" }).click();
  await expect(row).toContainText("Đã kết thúc");
  await expect(row.getByRole("button", { name: "Ngừng chiếu" })).toHaveCount(0);
  expect(await findByTitle(request, `${title} (sửa)`)).toMatchObject({ status: "ENDED" });
});

test("admin: lỗi validation của backend hiện dưới ô nhập", async ({ page, request }) => {
  const title = newTitle("Invalid");
  await openAdminMovies(page);

  // Client validate đã chặn hết dữ liệu sai, nên sửa body ngay trước khi gửi để backend thật trả 400.
  // (page.route không thấy request đi qua service worker của MSW.)
  await page.evaluate(() => {
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (body) {
      const patched = typeof body === "string" ? JSON.stringify({ ...JSON.parse(body), durationMinutes: 0 }) : body;
      send.call(this, patched);
    };
  });

  await page.getByRole("button", { name: "Thêm phim" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tên phim").fill(title);
  await dialog.getByLabel("Thời lượng (phút)").fill("90");
  await dialog.getByLabel("Ngày khởi chiếu").fill("2026-12-20");
  await dialog.getByRole("button", { name: "Thêm phim" }).click();

  await expect(dialog.getByLabel("Thời lượng (phút)")).toHaveAccessibleDescription("Thời lượng phải lớn hơn 0 phút");
  await expect(dialog.getByRole("alert")).toHaveText("Dữ liệu đầu vào không hợp lệ");
  expect(await findByTitle(request, title)).toBeUndefined();
});
