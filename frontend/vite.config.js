import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const proxy = { "/api": "http://localhost:5001" };

export default defineConfig({
  esbuild: { jsx: "automatic" },
  server: {
    proxy,
    fs: { allow: [".", fileURLToPath(new URL("../shared", import.meta.url))] },
  },
  preview: { proxy },
});
