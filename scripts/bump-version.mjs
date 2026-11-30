// Bumps the app version across Cargo.toml, package.json and src-tauri/tauri.conf.json,
// or bumps the browser extension version in browser-extension/manifest.base.json when --ext is passed.
// Usage:
//   node scripts/bump-version.mjs <patch|minor|major|X.Y.Z>
//   node scripts/bump-version.mjs --ext <patch|minor|major|X.Y.Z>
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const isExt = args[0] === "--ext";
const arg = (isExt ? args[1] : args[0] ?? "").trim();

if (!arg) {
  console.error("Usage: node scripts/bump-version.mjs [--ext] <patch|minor|major|X.Y.Z>");
  process.exit(1);
}

function computeNext(current, spec) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(current);
  if (!m) {
    console.error(`Current version "${current}" is not X.Y.Z`);
    process.exit(1);
  }
  const [maj, min, pat] = m.slice(1).map(Number);
  if (spec === "patch") return `${maj}.${min}.${pat + 1}`;
  if (spec === "minor") return `${maj}.${min + 1}.0`;
  if (spec === "major") return `${maj + 1}.0.0`;
  if (/^\d+\.\d+\.\d+$/.test(spec)) return spec;
  console.error(`Invalid version argument: "${spec}". Use patch, minor, major, or X.Y.Z`);
  process.exit(1);
}

if (isExt) {
  const mfPath = join(root, "browser-extension", "manifest.base.json");
  const mf = JSON.parse(readFileSync(mfPath, "utf8"));
  const current = mf.version;
  const next = computeNext(current, arg);
  mf.version = next;
  writeFileSync(mfPath, JSON.stringify(mf, null, 2) + "\n", "utf8");
  console.log(`Extension version bumped: ${current} -> ${next}`);
  console.log("  Updated: browser-extension/manifest.base.json");
  process.exit(0);
}

const pkgPath = join(root, "package.json");
const cargoPath = join(root, "Cargo.toml");
const tauriPath = join(root, "src-tauri", "tauri.conf.json");

const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
const current = pkg.version;
const next = computeNext(current, arg);

// 1. package.json
pkg.version = next;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");

// 2. Cargo.toml ([workspace.package] version)
const cargo = readFileSync(cargoPath, "utf8");
const cargoNext = cargo.replace(/(^\[workspace\.package\][\s\S]*?^version\s*=\s*")[^"]+(")/m, `$1${next}$2`);
if (cargoNext === cargo && current !== next) {
  console.error("Could not find version in Cargo.toml [workspace.package]");
  process.exit(1);
}
writeFileSync(cargoPath, cargoNext, "utf8");

// 3. src-tauri/tauri.conf.json
const tauri = JSON.parse(readFileSync(tauriPath, "utf8"));
tauri.version = next;
writeFileSync(tauriPath, JSON.stringify(tauri, null, 2) + "\n", "utf8");

console.log(`Version bumped: ${current} -> ${next}`);
console.log("  Updated: package.json");
console.log("  Updated: Cargo.toml");
console.log("  Updated: src-tauri/tauri.conf.json");
