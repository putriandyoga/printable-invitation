// What start.bat runs (and `node scripts/start.mjs` anywhere): builds the studio when there is no
// build yet or its sources changed since (after an update), starts it with `next start`, and
// opens the browser only once the studio answers.
//   node scripts/start.mjs [--no-open]
// PORT (default 3000) is the port; the API guard reads the same variable.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const port = process.env.PORT || "3000";
const url = `http://localhost:${port}`;
const open = !process.argv.includes("--no-open") && process.env.STUDIO_NO_OPEN !== "1";

// The build is out of date when these sources differ from the ones it was made from. A
// fingerprint of their contents is kept beside the build (dates can't be trusted after an
// update is unzipped or copied).
const SOURCES = ["src", "public", "docs/guide", "package.json", "bun.lock", "next.config.ts", "tsconfig.json"];
const STAMP = path.join(".next", "studio-sources.sha1");

function addTo(hash, dir, rel) {
  const full = path.join(dir, rel);
  let st;
  try {
    st = statSync(full);
  } catch {
    return;
  }
  if (st.isDirectory()) {
    for (const name of readdirSync(full).sort()) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      addTo(hash, dir, path.join(rel, name));
    }
    return;
  }
  hash.update(rel.split(path.sep).join("/") + "\0");
  hash.update(readFileSync(full));
  hash.update("\0");
}

export function sourcesFingerprint(dir = root) {
  const hash = createHash("sha1");
  for (const s of SOURCES) addTo(hash, dir, s);
  return hash.digest("hex");
}

// Why the studio must be built before it starts, or null when the build is current.
export function buildIsStale(dir = root) {
  if (!existsSync(path.join(dir, ".next", "BUILD_ID"))) return "there is no build yet";
  let stamp = "";
  try {
    stamp = readFileSync(path.join(dir, STAMP), "utf8").trim();
  } catch {
    return "the build is from an older version";
  }
  return stamp === sourcesFingerprint(dir) ? null : "the studio was updated since the last build";
}

async function answers() {
  try {
    const r = await fetch(`${url}/api/settings`);
    return r.ok;
  } catch {
    return false;
  }
}

function openBrowser() {
  const [cmd, args] =
    process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] :
    process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  spawn(cmd, args, { stdio: "ignore", detached: true }).on("error", () => {
    console.log(`Open ${url} in your browser.`);
  }).unref();
}

async function main() {
  if (!/^\d{1,5}$/.test(port)) {
    console.error(`PORT must be a number, such as 3000 (it is "${port}").`);
    process.exit(1);
  }
  if (!existsSync(nextBin)) {
    console.error("The studio's parts are not installed. Run setup.bat first.");
    process.exit(1);
  }
  // a second double-click: the studio is already there, so just show it
  if (await answers()) {
    console.log(`The studio is already running at ${url}.`);
    if (open) openBrowser();
    return;
  }

  const why = buildIsStale();
  if (why) {
    console.log(`Building the studio (${why}). This takes a minute or two...`);
    const built = spawnSync(process.execPath, [nextBin, "build"], { cwd: root, stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
    if (built.status !== 0) {
      console.error("The build did not finish. See the messages above.");
      process.exit(built.status ?? 1);
    }
    writeFileSync(path.join(root, STAMP), sourcesFingerprint() + "\n");
  }

  console.log(`Starting the studio at ${url}. Keep this window open while you work.`);
  const server = spawn(process.execPath, [nextBin, "start", "-p", port], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, PORT: port, NEXT_TELEMETRY_DISABLED: "1" },
  });
  const stop = () => server.kill("SIGTERM");
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  server.on("exit", (code) => process.exit(code ?? 0));

  // open the browser once the studio answers, not before
  const deadline = Date.now() + 120000;
  while (server.exitCode === null && Date.now() < deadline) {
    if ((await answers()) && server.exitCode === null) {
      console.log(`The studio is ready at ${url}`);
      if (open) openBrowser();
      return;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  if (server.exitCode === null) console.log(`The studio is slow to answer. Open ${url} in your browser in a moment.`);
}

// run as a program, also when reached through a symlink or junction
const real = (f) => { try { return realpathSync(f); } catch { return path.resolve(f); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) void main();
