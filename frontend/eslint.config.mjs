import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Advisory React-compiler rules: ~100 existing effects (data loading on mount, deps lists) predate them and a
  // blanket rewrite risks behaviour changes. Kept visible as warnings; new code should satisfy them.
  {
    files: ["**/*.{ts,tsx,js,jsx}"],
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // MediaPipe's engine, copied from node_modules
    "public/mediapipe/**",
    "public/pdfjs/**",
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "tmp/**",
    "*.cjs",
    "scratch.js",
    "create_*.js",
  ]),
]);

export default eslintConfig;
