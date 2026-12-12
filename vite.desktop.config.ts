import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

function desktopModuleOverrides(): Plugin {
  const desktopAi = path.resolve(__dirname, "./src/lib/water-ai.desktop.ts");
  const desktopStartShim = path.resolve(__dirname, "./src/lib/tanstack-start.desktop.ts");

  return {
    name: "stillwater-desktop-overrides",
    enforce: "pre",
    resolveId(source) {
      if (source === "@/lib/water-ai.functions" || source.endsWith("/lib/water-ai.functions")) {
        return desktopAi;
      }
      if (source === "@tanstack/react-start") {
        return desktopStartShim;
      }
      return null;
    },
    async closeBundle() {
      const fs = await import("node:fs/promises");
      const outDir = path.resolve(__dirname, "dist-desktop");
      const srcHtml = path.join(outDir, "desktop.html");
      const destHtml = path.join(outDir, "index.html");
      try {
        await fs.rename(srcHtml, destHtml);
      } catch {
        // already index.html or missing
      }
    },
  };
}

export default defineConfig({
  clearScreen: false,
  plugins: [
    desktopModuleOverrides(),
    tailwindcss(),
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
    allowedHosts: true,
  },
  build: {
    outDir: "dist-desktop",
    emptyOutDir: true,
    target: ["es2021", "chrome105", "safari15"],
    rollupOptions: {
      input: path.resolve(__dirname, "desktop.html"),
    },
  },
});
