import path from "node:path";

// Read at call time so tests (and a changed env) can point DATA_DIR somewhere else.
export const config = {
  get dataDir(): string {
    return process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve(process.cwd(), "../studio-data");
  },
};
