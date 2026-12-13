// Usage: node --env-file=<private env file> scripts/deploy-check.mjs
// Prints variable names and feature switches only. Makes no network calls.
import { checkDeployEnv } from "./deploy-env.mjs";

const result = checkDeployEnv(process.env);
for (const e of result.errors) console.log("ERROR   " + e);
for (const w of result.warnings) console.log("WARNING " + w);
for (const [name, enabled] of Object.entries(result.features))
  console.log("FEATURE " + name + ": " + (enabled ? "on" : "off"));
console.log(
  result.ok ? "Environment looks deployable." : "Fix the errors above.",
);
process.exit(result.ok ? 0 : 1);
