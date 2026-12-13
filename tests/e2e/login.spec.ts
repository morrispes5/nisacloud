import { capture, explorer, buckets, folders, files } from "./visual";
import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { SignJWT } from "jose";
import { randomUUID } from "node:crypto";
const live = process.env.NISA_LOCAL_SUPABASE === "1";
const accounts = ["admin", "demo"].map((role) => ({
  role,
  id: randomUUID(),
  email: live
    ? process.env["SEED_" + role.toUpperCase() + "_EMAIL"]!
    : role + "@example.test",
  password: live
    ? process.env["SEED_" + role.toUpperCase() + "_PASSWORD"]!
    : "local-test-password",
}));

// Local HTTP fixture exercises real SSR client cookies without cloud credentials.
const sessions = new Map<string, (typeof accounts)[number]>();
const fixture = createServer(async (req, res) => {
  const path = new URL(req.url!, "http://localhost").pathname;
  let body = "";
  for await (const chunk of req) body += chunk;
  const send = (status: number, value: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  const key = req.headers.authorization?.slice(7) ?? "";
  const account = sessions.get(key);
  if (path === "/auth/v1/token") {
    const data = JSON.parse(body);
    const user = accounts.find(
      (a) => a.email === data.email && a.password === data.password,
    );
    if (!user)
      return send(400, {
        code: 400,
        error_code: "invalid_credentials",
        msg: "Invalid credentials",
      });
    const token = await new SignJWT({ sub: user.id, role: "authenticated" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(crypto.getRandomValues(new Uint8Array(32)));
    sessions.set(token, user);
    return send(200, {
      access_token: token,
      token_type: "bearer",
      expires_in: 3600,
      refresh_token: randomUUID(),
      user: { id: user.id, email: user.email },
    });
  }
  if (path === "/rest/v1/audit_events" && key === "test-only")
    return send(201, null);
  if (!account) return send(401, { message: "Unauthorized" });
  if (path === "/rest/v1/audit_events") return send(200, []);
  if (path === "/auth/v1/user")
    return send(200, { id: account.id, email: account.email });
  if (path === "/auth/v1/logout") {
    sessions.delete(key);
    return send(204, null);
  }
  if (path === "/rest/v1/profiles")
    return send(200, [
      {
        id: account.id,
        role: account.role,
        displayName: account.role === "admin" ? "Nisa" : "Demo",
      },
    ]);
  if (path === "/rest/v1/rpc/search_files") {
    const { term, scope_in } = JSON.parse(body);
    const needle = String(term).trim().toLowerCase();
    const entries = files
      .filter(
        (f) =>
          f.name.toLowerCase().includes(needle) &&
          (!scope_in.bucketId || scope_in.bucketId === f.bucket_id),
      )
      .map((f) => ({
        position: [f.name.toLowerCase(), randomUUID()],
        item: {
          id: f.id,
          name: f.name,
          bucketId: f.bucket_id,
          folderId: f.folder_id,
          sizeBytes: f.size_bytes,
          mimeType: "application/pdf",
          createdAt: f.updated_at,
          updatedAt: f.updated_at,
          location: { bucketName: "bucket-akademik", path: [] },
        },
      }));
    return send(200, { entries });
  }
  for (const [name, rows] of Object.entries({ buckets, folders, files })) {
    if (path === "/rest/v1/" + name) {
      res.setHeader(
        "Content-Range",
        "0-" + (rows.length - 1) + "/" + rows.length,
      );
      return send(200, rows);
    }
  }
  send(404, {});
});
test.beforeAll(async () => {
  if (!live)
    await new Promise<void>((resolve) =>
      fixture.listen(55491, "127.0.0.1", resolve),
    );
});
test.afterAll(async () => {
  if (!live) fixture.close();
});
test("keyboard, language, theme and mobile layout", async ({ page }) => {
  await page.goto("/id/login");
  await expect(page.getByRole("heading")).toHaveText("Masuk ke NisaCloud");
  await expect(page.getByRole("button", { name: "Sistem" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("img", { name: "NisaCloud" })).toHaveJSProperty(
    "naturalWidth",
    223,
  );
  await page.screenshot({ path: "test-results/login-id.png" });
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByRole("heading")).toHaveText("Sign in to NisaCloud");
  await page.getByRole("button", { name: "Dark" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.locator("#email").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#password")).toBeFocused();
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 820 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    if (width === 390)
      await page.screenshot({ path: "test-results/login-en-mobile.png" });
  }
});
test("rejects cross-origin requests and anonymous access", async ({
  page,
  request,
}) => {
  const denied = await request.post("/api/v1/auth/login", {
    headers: { Origin: "https://other.example" },
    data: {},
  });
  expect(denied.status()).toBe(403);
  await page.goto("/en/overview");
  await expect(page).toHaveURL(/en\/login/);
});
for (const account of accounts)
  test("login and logout as " + account.role, async ({ page }) => {
    await page.goto("/en/login");
    await page.locator("#email").fill(account.email);
    await page.locator("#password").fill("invalid-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator("#notice")).toHaveText(
      "Check your email and password and try again.",
    );
    await page.locator("#password").fill(account.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/en\/overview/);
    const session = (await page.context().cookies()).find((cookie) =>
      cookie.name.includes("auth-token"),
    );
    expect(session?.httpOnly).toBe(true);
    await expect(
      page
        .getByRole("complementary")
        .getByText(
          account.role === "admin" ? "Administrator" : "Demo · Read only",
        ),
    ).toBeVisible();
    if (!live) await explorer(page, account.role);
    const auditLink = page
      .getByRole("complementary")
      .getByRole("link", { name: "Audit log" });
    await expect(auditLink).toHaveCount(account.role === "admin" ? 1 : 0);
    const audit = await page.request.get("/api/v1/audit");
    expect(audit.status()).toBe(account.role === "admin" ? 200 : 403);
    expect(audit.headers()["cache-control"]).toBe("private, no-store");
    if (account.role === "admin") {
      await auditLink.click();
      await expect(
        page.getByRole("heading", { name: "Audit log" }),
      ).toBeVisible();
      if (!live) {
        await expect(page.getByText("No audit entries yet.")).toBeVisible();
        await capture(page, "audit-admin", 390);
      }
      await page.goto("/en/overview");
    } else {
      await page.goto("/en/audit");
      await expect(
        page.getByRole("heading", { name: "Audit log" }),
      ).toHaveCount(0);
      await page.goto("/en/overview");
    }
    const client = page.request;
    const headers = {
      Origin: "http://127.0.0.1:3147",
      "Idempotency-Key": randomUUID(),
    };
    const deniedUpload = await client.post("/api/v1/uploads", {
      headers,
      data: {
        bucketId: randomUUID(),
        sizeBytes: 50000001,
        name: "test.pdf",
        mimeType: "application/pdf",
      },
    });
    expect(deniedUpload.status()).toBe(account.role === "demo" ? 403 : 413);
    const denied = await client.post("/api/v1/buckets", {
      headers,
      data: { name: "bucket-demo-uas" },
    });
    expect(denied.status()).toBe(account.role === "demo" ? 403 : 503);
    if (live && process.env.GITHUB_ACTIONS === "true") {
      const index = await client.get("/api/v1/buckets");
      expect(index.status()).toBe(200);
      const bucket = (await index.json()).data.find(
        (b: { name: string }) => b.name === "bucket-ci",
      );
      const base = "/api/v1/buckets/" + bucket.id;
      const put = () =>
        client.post(base + "/folders", {
          headers,
          data: { name: "Data_Mahasiswa" },
        });
      if (account.role === "demo") {
        expect((await put()).status()).toBe(403);
      } else {
        const created = await put();
        expect(created.status()).toBe(201);
        const folder = (await created.json()).data;
        expect((await (await put()).json()).data.id).toBe(folder.id);
        const conflict = await client.post(base + "/folders", {
          headers,
          data: { name: "Other" },
        });
        expect(conflict.status()).toBe(409);
        await page.goto("/en/buckets/" + bucket.id);
        await page.getByText("Data_Mahasiswa", { exact: true }).click();
        await page.reload();
        await expect(
          page.getByRole("heading", { name: "Data_Mahasiswa" }),
        ).toBeVisible();
        await page.getByRole("button", { name: "New folder" }).click();
        await page.locator("#entry").fill("Semester_1");
        await page
          .getByRole("dialog")
          .getByRole("button", { name: "Create", exact: true })
          .click();
        await expect(
          page.getByText("Semester_1", { exact: true }),
        ).toBeVisible();
        const children = await client.get(
          base + "/children?folderId=" + folder.id,
        );
        expect((await children.json()).meta.breadcrumb[0].name).toBe(
          "Data_Mahasiswa",
        );
        const remove = () =>
          client.delete("/api/v1/folders/" + folder.id, {
            headers: { ...headers, "Idempotency-Key": randomUUID() },
            data: { confirmation: folder.name },
          });
        expect((await remove()).status()).toBe(409);
        await page.getByRole("button", { name: "Details Semester_1" }).click();
        await page.getByRole("button", { name: "Delete folder" }).click();
        await page.locator("#entry").fill("Semester_1");
        await page.getByRole("button", { name: "Delete permanently" }).click();
        await expect(page.getByText("This folder is empty.")).toBeVisible();
        expect((await remove()).status()).toBe(204);
        await page.goto("/en/overview");
      }
    }
    const me = await page.request.get("/api/v1/me");
    expect((await me.json()).data.role).toEqual(account.role);
    expect(me.headers()["cache-control"]).toContain("no-store");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/en\/login/);
    expect((await page.request.get("/api/v1/me")).status()).toBe(401);
  });

test("landing and login layouts", async ({ page }) => {
  for (const path of ["", "/login"]) {
    await page.goto("/id" + path);
    await capture(page, path ? "signin" : "landing", 1440);
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page).toHaveURL(new RegExp("/en" + path + "$"));
    await page.getByRole("button", { name: "Dark" }).click();
    await capture(page, path ? "signin-dark" : "landing-dark", 390);
    await capture(page, path ? "signin-dark" : "landing-dark", 320);
    await page.getByRole("button", { name: "Light" }).click();
  }
});
