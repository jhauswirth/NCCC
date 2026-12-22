import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// The app version shown in the About pop-up comes from "version" in package.json.
const pkgUrl = new URL("./package.json", import.meta.url);
const { version } = JSON.parse(readFileSync(pkgUrl, "utf8"));

// The version is read once at startup, so restart the dev server when package.json changes.
const restartOnVersionChange = {
  name: "restart-on-package-json-change",
  configureServer(server) {
    const file = fileURLToPath(pkgUrl).replaceAll("\\", "/"); // Vite reports forward-slash paths
    server.watcher.add(file);
    server.watcher.on("change", (changed) => changed.replaceAll("\\", "/") === file && server.restart());
  },
};

// The NCCC site sends no CORS headers, so the browser can't fetch it directly.
// Proxy it through the dev/preview server instead.
const proxy = {
  // The entrants list lives in a different app on the same host (must come before the general rule).
  "/nccc-api/ListEntrantsForRegistration.php": {
    target: "https://www.corvettesnccc.org",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/nccc-api/, "/NCCCOnlineRegistration/Programs"),
  },
  // /nccc-api/<year>/Page.php -> that year's competition database.
  "/nccc-api": {
    target: "https://www.corvettesnccc.org",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/nccc-api\/(\d{4})/, "/NCCCCompetitionDatabase/$1/Programs"),
  },
};

export default defineConfig({
  plugins: [restartOnVersionChange],
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: { proxy },
  preview: { proxy },
});
