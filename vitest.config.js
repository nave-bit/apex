import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    setupFiles: ["./tests/setup.js"],
    include: ["src/**/*.test.{js,mjs,jsx}", "tests/**/*.test.{js,mjs,jsx}"],
    // Jamais de connexion à Supabase pendant les tests, même si un .env local existe.
    env: { VITE_SUPABASE_URL: "", VITE_SUPABASE_PUBLISHABLE_KEY: "" },
  },
});
