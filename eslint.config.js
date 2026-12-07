import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  { ignores: ["dist/**", "node_modules/**", "coverage/**"] },
  js.configs.recommended,
  {
    files: ["**/*.{js,jsx,mjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser },
    },
    settings: { react: { version: "18.3" } },
    plugins: { react, "react-hooks": reactHooks },
    rules: {
      // Détecte les variables / composants utilisés mais jamais importés (erreur à l'exécution sinon).
      "no-undef": "error",
      "react/jsx-no-undef": "error",
      "react/jsx-uses-vars": "error",
      "react/jsx-key": "warn",
      "react-hooks/rules-of-hooks": "error",
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none", varsIgnorePattern: "^_" }],
      // Le code utilise volontairement des blocs `catch {}` vides (stockage local indisponible, etc.).
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // Service worker
    files: ["public/sw.js"],
    languageOptions: { globals: { ...globals.serviceworker } },
  },
  {
    // Scripts Node, tests et configuration
    files: ["scripts/**", "**/*.test.{js,mjs,jsx}", "*.config.js", "tests/**"],
    languageOptions: { globals: { ...globals.node } },
  },
];
