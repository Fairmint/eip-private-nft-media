import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: "demo/web",
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
