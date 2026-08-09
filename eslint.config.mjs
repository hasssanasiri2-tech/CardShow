import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // CardShow intentionally resets view state when a selected show/tab changes.
      // These effects synchronize component state with external navigation and data.
      "react-hooks/set-state-in-effect": "off",
      // Several effects intentionally depend on stable scalar keys rather than regenerated arrays/functions.
      "react-hooks/exhaustive-deps": "off",
      // Existing poster/avatar markup relies on remote runtime URLs and custom loading behavior.
      "@next/next/no-img-element": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "dist/**",
    "out/**",
    "build/**",
    "work/**",
    "node_modules/**",
    "next-env.d.ts",
    ".migration-backups/**",
    ".dev-logs/**",
    ".npm-cache/**",
    ".vinext/**",
  ]),
]);

export default eslintConfig;
