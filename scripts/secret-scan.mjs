// Scans committed files for credential-shaped values.
// Reports the file, line and rule only, never the matched text.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const rules = [
  ["Supabase secret key", /sb_secret_[A-Za-z0-9_-]{16,}/],
  ["JWT", /eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/],
  ["private key block", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["AWS-style access key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["signed URL", /X-Amz-(?:Signature|Credential)=[A-Za-z0-9%]{16,}/],
  [
    "database URL with password",
    /postgres(?:ql)?:\/\/[^:\s/]+:[^@\s]+@(?!(?:localhost|127\.0\.0\.1)[:/])/,
  ],
  [
    "filled env secret",
    /^\s*(?:export\s+)?[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|APPLICATION_KEY)[A-Z0-9_]*\s*=\s*["']?[^\s"'#]{8,}/,
  ],
];

export function scanText(path, text) {
  const findings = [];
  text.split("\n").forEach((line, index) => {
    for (const [rule, pattern] of rules)
      if (pattern.test(line)) findings.push({ path, line: index + 1, rule });
  });
  return findings;
}

export function scanTracked() {
  const paths = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
  const findings = [];
  for (const path of paths) {
    const bytes = readFileSync(path);
    if (bytes.length > 2_000_000 || bytes.includes(0)) continue;
    findings.push(...scanText(path, bytes.toString("utf8")));
  }
  return { files: paths.length, findings };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { files, findings } = scanTracked();
  for (const f of findings) console.error(`✗ ${f.path}:${f.line} ${f.rule}`);
  if (findings.length) process.exit(1);
  console.log(`No credential-shaped values in ${files} tracked files.`);
}
