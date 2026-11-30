// Fetches the official yt-dlp release binary into src-tauri/resources/bin so it
// is bundled with the installer. yt-dlp is released under the Unlicense.
//
// Pass --force (or FORCE_FETCH_ENGINES=1) to re-download even when already present.
import { createHash } from "node:crypto";
import { existsSync, statSync, mkdirSync, writeFileSync, chmodSync, readdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const force = argv.includes("--force") || process.env.FORCE_FETCH_ENGINES === "1";
const posArg = argv.find((a) => !a.startsWith("--"));
const target = process.env.TAURI_ENV_TARGET_TRIPLE || posArg || `${process.arch}-${process.platform}`;
const isWin = /windows|win32/.test(target);
const isMac = /apple|darwin/.test(target);
const isArm = /aarch64|arm64/.test(target);
const asset = isWin ? "yt-dlp.exe" : isMac ? "yt-dlp_macos" : isArm ? "yt-dlp_linux_aarch64" : "yt-dlp_linux";
const version = process.env.YTDLP_VERSION;
const outDir = join(root, "src-tauri", "resources", "bin");
const out = join(outDir, isWin ? "yt-dlp.exe" : "yt-dlp");

if (!force && !version && existsSync(out) && statSync(out).size > 1024 * 1024) {
  console.log(`yt-dlp already cached (${(statSync(out).size / 1048576).toFixed(1)} MB) -> ${out} (use --force to re-download)`);
  process.exit(0);
}

const base = version
  ? `https://github.com/yt-dlp/yt-dlp/releases/download/${version}`
  : "https://github.com/yt-dlp/yt-dlp/releases/latest/download";

async function get(url, timeoutMs = 45000) {
  const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`GET ${url} -> HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

console.log(`Fetching yt-dlp (${version ?? "latest"}, ${asset})...`);
const sums = (await get(`${base}/SHA2-256SUMS`, 30000)).toString("utf8");
const line = sums.split("\n").find((l) => l.trim().split(/\s+/)[1]?.replace(/^\*/, "") === asset);
if (!line) throw new Error(`no checksum for ${asset} in SHA2-256SUMS`);
const expected = line.trim().split(/\s+/)[0].toLowerCase();
const bin = await get(`${base}/${asset}`, 120000);
const actual = createHash("sha256").update(bin).digest("hex");
if (actual !== expected) throw new Error(`checksum mismatch for ${asset}: expected ${expected}, got ${actual}`);

mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) {
  if (f !== "README.md") rmSync(join(outDir, f), { force: true });
}
writeFileSync(out, bin);
if (!isWin) chmodSync(out, 0o755);
console.log(`yt-dlp (${version ?? "latest"}, ${asset}) verified sha256=${actual} -> ${out}`);
