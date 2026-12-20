import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { editorServer } from "@bjj3d/editor/server";

const root = new URL("../../", import.meta.url);

// Relative base so the build works from any path (GitHub Pages serves it under /bjj3d/).
// BJJ3D_ADDITIONS points the local editor at another additions file (the end-to-end tests use
// a scratch copy, so they never touch the real data).
export default defineConfig({
  base: "./",
  // three.js is most of the code and changes far less often than the app: its own chunk stays cached across releases.
  build: { target: "es2022", chunkSizeWarningLimit: 800, rollupOptions: { output: { manualChunks: { three: ["three"] } } } },
  plugins: [
    editorServer({
      additions: process.env.BJJ3D_ADDITIONS ?? fileURLToPath(new URL("data/grapplemap/bjj3d.txt", root)),
      cwd: fileURLToPath(new URL("packages/data/", root)),
    }),
  ],
});
