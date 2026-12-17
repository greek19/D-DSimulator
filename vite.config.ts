import { defineConfig } from "vite";
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [
    react(),
    {
      name: "clean-generated-pages-assets",
      apply: "build",
      buildStart() {
        rmSync(fileURLToPath(new URL("./docs/assets", import.meta.url)), { recursive: true, force: true });
      },
    },
  ],
  base: "./",
  build: {
    outDir: "docs",
    emptyOutDir: false,
    rollupOptions: {
      output: { manualChunks: { react: ["react", "react-dom/client"] } },
    },
  },
});
