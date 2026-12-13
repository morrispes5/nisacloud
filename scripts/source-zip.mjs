// Builds the Mentari source archive from the committed tree only.
// Untracked and ignored files (env files, dependencies, builds, coursework) never enter the archive.
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { scanTracked } from "./secret-scan.mjs";

const blocked = [
  [/(^|\/)\.env(?!\.example$)/, "environment file"],
  [/(^|\/)node_modules\//, "dependency folder"],
  [/(^|\/)\.next\//, "build output"],
  [
    /(^|\/)(coverage|playwright-report|test-results|\.vercel)\//,
    "generated output",
  ],
  [
    /^(docs|reference|submission|\.codex-attachments)\//,
    "private coursework or local state",
  ],
  [/^supabase\/\.(temp|branches)\//, "local tool state"],
  [/\.(pem|key|p12|pfx)$/i, "key file"],
];
const required = [
  "package.json",
  "pnpm-lock.yaml",
  ".env.example",
  "README.md",
  "supabase/migrations/",
  "src/",
];

export function checkSourceList(paths) {
  const errors = [];
  for (const path of paths)
    for (const [pattern, why] of blocked)
      if (pattern.test(path)) errors.push(path + ": " + why);
  for (const need of required) {
    const found = need.endsWith("/")
      ? paths.some((path) => path.startsWith(need))
      : paths.includes(need);
    if (!found) errors.push("missing " + need);
  }
  return errors;
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });

function main() {
  if (git("status", "--porcelain").trim()) {
    console.error(
      "Commit or stash local changes first. The archive uses HEAD.",
    );
    process.exit(1);
  }
  const sha = git("rev-parse", "--short", "HEAD").trim();
  const paths = git("ls-tree", "-r", "--name-only", "HEAD")
    .split("\n")
    .filter(Boolean);
  const errors = checkSourceList(paths);
  if (errors.length) {
    for (const error of errors) console.error("✗ " + error);
    process.exit(1);
  }
  const { findings } = scanTracked();
  if (findings.length) {
    for (const f of findings) console.error(`✗ ${f.path}:${f.line} ${f.rule}`);
    process.exit(1);
  }
  mkdirSync("submission", { recursive: true });
  const out = "submission/nisacloud-source-" + sha + ".zip";
  git("archive", "--format=zip", "--prefix=nisacloud/", "-o", out, "HEAD");
  console.log(
    out + ": " + paths.length + " files, " + statSync(out).size + " bytes",
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
