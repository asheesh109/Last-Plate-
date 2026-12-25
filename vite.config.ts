import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    watch: { ignored: ["**/.local/**", "**/public/preview/**", "**/docs/**"] },
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local/**"],
    },
    proxy: { "/api": "http://127.0.0.1:4100" },
  },
  build: { outDir: "dist/client" },
  test: { include: ["tests/**/*.test.{ts,tsx}"], testTimeout: 20000 },
});
