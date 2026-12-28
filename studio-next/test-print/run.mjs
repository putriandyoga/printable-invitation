// bun run test:print: builds the studio once (next build), then runs the print suite, whose test
// files each start that build with `next start` on a free port.
//   node test-print/run.mjs [--no-build] [file ...]
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const noBuild = args.includes("--no-build") || process.env.PRINT_NO_BUILD === "1";
const files = args.filter((a) => a !== "--no-build");
const run = (cmd, argv) => spawnSync(cmd, argv, { cwd: root, stdio: "inherit" }).status ?? 1;

if (!noBuild) {
  const built = run(process.execPath, [path.join(root, "node_modules", "next", "dist", "bin", "next"), "build"]);
  if (built !== 0) process.exit(built);
}
process.exit(run(process.execPath, [
  "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
  "--test",
  "--test-concurrency=2",
  ...(files.length ? files : ["test-print/*.test.js"]),
]));
