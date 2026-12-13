import { it, expect } from "vitest";
// @ts-expect-error plain ESM script without types
import { checkSourceList } from "../../scripts/source-zip.mjs";

const base = [
  "package.json",
  "pnpm-lock.yaml",
  ".env.example",
  "README.md",
  "supabase/migrations/20261213000100_workspace.sql",
  "src/app/layout.tsx",
];

it("accepts the committed source tree with its configuration template", () => {
  expect(checkSourceList(base)).toEqual([]);
});

it("rejects env files, dependencies, builds, keys and private coursework", () => {
  const errors: string[] = checkSourceList([
    ...base,
    ".env.local",
    "apps/.env",
    "node_modules/x/index.js",
    ".next/server/app.js",
    "docs/laporan.pdf",
    "reference/soal.pdf",
    "certs/b2.pem",
  ]);
  expect(errors).toHaveLength(7);
  expect(errors.join("\n")).not.toContain(".env.example");
});

it("requires the lockfile, migrations and configuration template", () => {
  expect(checkSourceList(["package.json", "src/a.ts"])).toEqual([
    "missing pnpm-lock.yaml",
    "missing .env.example",
    "missing README.md",
    "missing supabase/migrations/",
  ]);
});
