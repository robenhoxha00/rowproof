import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/rowproof/",
  plugins: [react(), tailwindcss()],
  test: { include: ["tests/**/*.test.ts"] },
});
