import { defineConfig } from "vite";

// The NCCC site sends no CORS headers, so the browser can't fetch it directly.
// Proxy it through the dev/preview server instead.
const proxy = {
  "/nccc-api": {
    target: "https://www.corvettesnccc.org",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/nccc-api/, "/NCCCCompetitionDatabase/2026/Programs"),
  },
};

export default defineConfig({ server: { proxy }, preview: { proxy } });
