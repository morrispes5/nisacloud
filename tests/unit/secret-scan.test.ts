import { it, expect } from "vitest";
// @ts-expect-error plain ESM script without types
import { scanText } from "../../scripts/secret-scan.mjs";

// Samples are assembled at runtime so this file never matches the scanner.
const fake = "x".repeat(24);
const samples: Record<string, string> = {
  "Supabase secret key": "sb_" + "secret_" + fake,
  JWT: ["eyJ" + fake, "eyJ" + fake, fake].join("."),
  "private key block": "-----BEGIN " + "PRIVATE KEY-----",
  "AWS-style access key": "AKIA" + "ABCDEFGHIJKLMNOP",
  "signed URL": "?X-Amz-" + "Signature=" + "ab".repeat(16),
  "database URL with password":
    "postgres" + "://user:" + fake + "@db.example.com/x",
  "filled env secret": "B2_APPLICATION_" + "KEY=" + fake,
};

it("flags each credential shape with its line and rule only", () => {
  for (const [rule, text] of Object.entries(samples)) {
    const findings = scanText("f.txt", "safe\n" + text);
    expect(findings).toEqual([{ path: "f.txt", line: 2, rule }]);
    expect(JSON.stringify(findings)).not.toContain(fake);
  }
});

it("allows placeholders, code references and local test databases", () => {
  const text = [
    "SUPABASE_SECRET_KEY=",
    "const key = process.env.SUPABASE_SECRET_KEY!;",
    'SUPABASE_SECRET_KEY: "sb_secret_x",',
    "postgres" + "://postgres:postgres@127.0.0.1:54322/postgres",
    "SEED_ADMIN_EMAIL=admin@example.test",
  ].join("\n");
  expect(scanText(".env.example", text)).toEqual([]);
});
