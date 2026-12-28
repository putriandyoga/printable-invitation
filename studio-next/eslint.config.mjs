import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { rules: { "@typescript-eslint/no-explicit-any": "warn" } },
  {
    // Plain-JS engine and Sunflower pieces, copied from the old studio: not React code.
    files: ["src/engine/**/*.js", "src/themes/sunflower/**/*.js"],
    rules: { "react-hooks/rules-of-hooks": "off", "import/no-anonymous-default-export": "off" },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
