import { expect, type Page } from "@playwright/test";
export const buckets = [
  "akademik",
  "dosen",
  "materi",
  "administrasi",
  "arsip",
].map((key, i) => ({
  id: String(i + 1),
  name: "bucket-" + key,
  required: true,
}));
const date = "2026-12-11T08:00:00Z";
export const folders = [
  "Data_Mahasiswa",
  "Data_Nilai",
  "Kartu_Rencana_Studi",
  "Transkrip_Nilai",
].map((name, i) => ({
  id: "f" + i,
  name,
  parent_id: null,
  bucket_id: "1",
  created_at: date,
}));
export const files = [
  "KRS.docx",
  "Nilai_Mahasiswa.pdf",
  "Data_Mahasiswa.xlsx",
  "Z_Dokumentasi_" +
    "Kegiatan_Akademik_Semester_Gasal_2026_".repeat(3) +
    ".jpg",
].map((name, i) => ({
  name,
  id: "a" + i,
  folder_id: null,
  bucket_id: "1",
  size_bytes: 128000 * (i + 1),
  updated_at: date,
}));
export async function capture(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    width,
  );
  await page.screenshot({
    path: "test-results/" + name + "-" + width + ".png",
    fullPage: true,
    animations: "disabled",
  });
}
export async function explorer(page: Page, role: string) {
  await capture(page, "overview-" + role, 1440);
  await page.goto("/id/buckets");
  await capture(page, "buckets-" + role, 1440);
  if (role === "admin") {
    await page.getByRole("button", { name: "Buat bucket" }).click();
    await page.locator("#entry").fill("bucket-demo-uas");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Buat", exact: true })
      .click();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
      "belum terhubung",
    );
    await page.keyboard.press("Escape");
  }
  await page.goto("/id/buckets/1");
  await expect(page.getByText("KRS.docx", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Detail KRS.docx" }).click();
  const info = page.getByRole("dialog");
  await expect(info.getByRole("button", { name: "Unduh" })).toBeVisible();
  await expect(info.getByRole("button", { name: "Pratinjau" })).toHaveCount(0);
  await expect(
    info.getByText("Berkas DOCX dan XLSX hanya bisa diunduh."),
  ).toBeVisible();
  await expect(
    info.getByRole("button", { name: "Bagikan tautan" }),
  ).toHaveCount(role === "admin" ? 1 : 0);
  await expect(info.getByRole("button", { name: "Hapus berkas" })).toHaveCount(
    role === "admin" ? 1 : 0,
  );
  await info.getByRole("button", { name: "Unduh" }).click();
  await expect(info.getByRole("alert")).toHaveText(
    "Akses berkas belum diaktifkan di server ini.",
  );
  if (role === "admin") {
    await info.getByRole("button", { name: "Bagikan tautan" }).click();
    const create = info.getByRole("button", { name: "Buat tautan" });
    await expect(create).toBeDisabled();
    await info.getByRole("checkbox").check();
    await expect(create).toBeEnabled();
    await info.getByRole("button", { name: "Hapus berkas" }).click();
    await expect(create).toHaveCount(0);
    const confirm = info.getByRole("button", { name: "Hapus permanen" });
    const typed = info.getByLabel("Ketik KRS.docx", { exact: false });
    await expect(confirm).toBeDisabled();
    await typed.fill("krs.docx");
    await expect(confirm).toBeDisabled();
    await typed.fill("KRS.docx");
    await expect(confirm).toBeEnabled();
  }
  await capture(page, "file-actions-" + role, 390);
  await page.keyboard.press("Escape");
  await capture(page, "explorer-" + role, 1440);
  if (role === "admin") {
    let puts = 0;
    await page.route("**/api/v1/uploads**", (route) => {
      const url = new URL(route.request().url());
      const body = route.request().postDataJSON();
      if (
        url.pathname.endsWith("/uploads") &&
        body.name === "sample.pdf" &&
        body.overwriteFileId !== "1"
      )
        return route.fulfill({
          status: 409,
          json: { error: { code: "NAME_CONFLICT", existingFileId: "1" } },
        });
      if (url.pathname.endsWith("/sign"))
        return route.fulfill({
          json: {
            url: url.origin + "/test-put",
            key: "staging/test",
            headers: { "Content-Type": "application/pdf" },
          },
        });
      return route.fulfill({
        json: { data: { sessionId: "local", key: "staging/test" } },
      });
    });
    await page.route("**/test-put", (route) => {
      puts++;
      return route.fulfill({
        status: 200,
        headers: { ETag: '"test"' },
        body: "",
      });
    });
    await page.getByRole("button", { name: "Unggah berkas" }).click();
    const panel = page.getByRole("dialog");
    await panel.locator("input[type=file]").setInputFiles([
      {
        name: "sample.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4"),
      },
      {
        name: "invalid.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("text"),
      },
    ]);
    await expect(panel.getByText(/Periksa isi/)).toBeVisible();
    await panel.getByRole("button", { name: "Simpan keduanya" }).click();
    await expect(panel.getByText("Berhasil diunggah")).toBeVisible();
    expect(puts).toBe(1);
    await capture(page, "upload-dialog", 390);
    const drop = () =>
      panel.locator(".drop").evaluate((node) => {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(
          new File(["%PDF-1.4"], "sample.pdf", { type: "application/pdf" }),
        );
        node.dispatchEvent(
          new DragEvent("drop", {
            bubbles: true,
            cancelable: true,
            dataTransfer,
          }),
        );
      });
    await drop();
    await panel.getByRole("button", { name: "Batalkan" }).click();
    await expect(panel.getByText("Dibatalkan")).toBeVisible();
    expect(puts).toBe(1);
    await drop();
    await panel.getByRole("button", { name: "Timpa" }).click();
    await expect(panel.getByText("Berhasil diunggah")).toHaveCount(2);
    expect(puts).toBe(2);

    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.getByRole("button", { name: "Folder baru" }).click();
    await page.locator("#entry").fill("../invalid");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Buat", exact: true })
      .click();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
      "Periksa kembali",
    );
    await capture(page, "folder-dialog", 390);
    await page.keyboard.press("Escape");
  }
  await page.getByRole("button", { name: "Kisi", exact: true }).click();
  await capture(page, "grid-" + role, 1280);
  await capture(page, "grid-" + role, 390);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Daftar", exact: true }).click();
  await page.getByRole("searchbox").fill("none");
  await expect(
    page.getByText('Tidak ada berkas bernama "none".'),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("NILAI");
  const results = page.getByRole("region", { name: "Hasil pencarian" });
  await expect(results.getByText("Nilai_Mahasiswa.pdf")).toBeVisible();
  await expect(results.getByText("bucket-akademik")).toBeVisible();
  await expect(results.getByText("KRS.docx")).toHaveCount(0);
  await capture(page, "search-" + role, 390);
  await page.getByRole("searchbox").fill("krs");
  await results.getByText("KRS.docx", { exact: true }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await expect(page.getByText("KRS.docx", { exact: true })).toBeVisible();
  await page.goto("/id/buckets");
  await page.getByRole("searchbox").fill("data");
  await expect(
    page.getByRole("link", { name: /Data_Mahasiswa\.xlsx/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Hapus pencarian" }).click();
  await page.goto("/id/buckets/1");
  await page.getByRole("button", { name: "Gelap" }).click();
  for (const width of [768, 390, 320])
    await capture(page, "mobile-" + role, width);
  await page.getByRole("button", { name: "Navigasi" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText("Data_Nilai", { exact: true }).click();
  await expect(page.getByText("Folder ini kosong.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Folder baru" })).toHaveCount(
    role === "admin" ? 1 : 0,
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en/overview");
}
