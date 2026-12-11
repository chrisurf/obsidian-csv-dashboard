import globals from "globals";
import tseslint from "typescript-eslint";
import obsidianmd from "eslint-plugin-obsidianmd";
import comments from "@eslint-community/eslint-plugin-eslint-comments";
import { fileURLToPath } from "url";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

/** @type {import('eslint').Linter.Config[]} */
export default [
  {
    ignores: ["main.js", "node_modules/**", "*.map", "tests/**", "test/**", "scripts/**"],
  },
  {
    files: ["**/*.{js,mjs,cjs,ts}"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  // Enable typed linting for the TypeScript sources (required by several
  // Obsidian guideline rules, e.g. no-floating-promises / await-thenable).
  {
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: rootDir,
      },
    },
  },
  ...tseslint.configs.recommended,
  // Obsidian community plugin guidelines — the same ruleset the official
  // plugin scanner uses. Keeps releases free of the flagged API/CSS issues.
  ...obsidianmd.configs.recommended,
  // Scanner parity for eslint-disable directives. The community scorecard
  // rejects (a) any disable that lacks an inline `-- reason` description and
  // (b) disabling its own rules at all. Suppressing an Obsidian rule instead of
  // fixing the code is exactly what turned warnings into blocking errors on the
  // 1.16.4 review, so make both a local/CI failure.
  {
    files: ["**/*.{js,mjs,cjs,ts}"],
    plugins: { "@eslint-community/eslint-comments": comments },
    rules: {
      "@eslint-community/eslint-comments/require-description": "error",
      "@eslint-community/eslint-comments/no-restricted-disable": [
        "error",
        "obsidianmd/*",
        "@typescript-eslint/no-deprecated",
      ],
    },
  },
  {
    files: ["**/*.ts"],
    rules: {
      // TypeScript itself reports undefined identifiers; the core no-undef
      // rule double-reports TS types/Node globals and is off for TS projects.
      "no-undef": "off",
      // Flag redundant `as`/`!` assertions (the official plugin scanner reports
      // these). Type-aware; kept on so they don't creep back in.
      //
      // IMPORTANT — this rule only matches the scanner if our typescript-eslint
      // version is at least as new as the scanner's. The rule's ability to see a
      // redundant assertion improves between releases, so an older pin reports
      // FEWER findings and gives false confidence: 1.16.3 shipped with 8.46.3
      // (0 findings locally) while the scanner ran 8.64.0 and published 11
      // warnings against src/. It does NOT depend on tsconfig strictness — a
      // stricter tsconfig reports fewer, not more. Keep typescript-eslint
      // reasonably current, and treat a sudden drop in findings after a
      // downgrade as a red flag rather than a fix.
      //
      // It DOES depend on tsconfig strictness: without "strict" (strictBindCallApply)
      // `fn.call(...)` returns `any`, so an assertion on it looks needed here
      // while the scanner, type-checking strictly, reports it (0.5.0 review,
      // src/dashboard/index.ts). Keep "strict": true in tsconfig.json.
      "@typescript-eslint/no-unnecessary-type-assertion": "error",
      // No version guards. Whether obsidianmd/no-unsupported-api accepts a
      // requireApiVersion() guard depends on its shape and on the scanner's
      // build of the rule: the 0.5.0 review rejected an early return and a
      // guard joined with && although the rule passed both locally. An API
      // newer than minAppVersion means raising minAppVersion in manifest.json.
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "obsidian",
              importNames: ["requireApiVersion"],
              message:
                "Don't guard newer APIs: the community scanner may not accept the guard. Raise minAppVersion in manifest.json instead.",
            },
          ],
        },
      ],
      // Scanner parity: these type-checked rules are what the community
      // scorecard reports. no-redundant-type-constituents catches a union
      // component that resolved to TS's `error`/`any` type; no-deprecated
      // catches use of APIs marked @deprecated in the Obsidian typings.
      "@typescript-eslint/no-redundant-type-constituents": "error",
      "@typescript-eslint/no-deprecated": "error",
      // ui/sentence-case stays on, as in the recommended config the scanner
      // uses. Word UI text so it passes rather than disabling the rule.
      //
      // The scanner reports the "no-unsafe-* on any" family as warnings on
      // the community page, so they are errors here.
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-return": "error",
      "@typescript-eslint/no-unsafe-argument": "error",
    },
  },
];
