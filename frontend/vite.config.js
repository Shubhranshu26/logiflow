import { defineConfig } from "vite";

const proxy = { "/api": "http://localhost:5001" };

export default defineConfig({
  esbuild: { jsx: "automatic" },
  server: { proxy },
  preview: { proxy },
});
