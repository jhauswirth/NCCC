import { defineConfig } from "vite";

// The NCCC site sends no CORS headers, so the browser can't fetch it directly.
// Proxy it through the dev/preview server instead.
const proxy = {
  // The entrants list lives in a different app on the same host (must come before the general rule).
  "/nccc-api/ListEntrantsForRegistration.php": {
    target: "https://www.corvettesnccc.org",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/nccc-api/, "/NCCCOnlineRegistration/Programs"),
  },
  "/nccc-api": {
    target: "https://www.corvettesnccc.org",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/nccc-api/, "/NCCCCompetitionDatabase/2026/Programs"),
  },
};

export default defineConfig({ server: { proxy }, preview: { proxy } });
