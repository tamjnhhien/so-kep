import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Trang được xuất bản dưới /so-kep/ trên GitHub Pages nên mọi đường dẫn phải tương đối.
export default defineConfig({
  root: path.resolve(__dirname, "web"),
  base: "./",
  plugins: [vue()],
  resolve: {
    alias: {
      "@core-js": path.resolve(__dirname, "core/js/target/js/core.js"),
    },
  },
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: true,
    target: "es2022",
  },
  server: {
    fs: {
      allow: [__dirname],
    },
  },
});
