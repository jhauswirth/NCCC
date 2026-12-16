// CORS proxy for the NCCC competition database (the NCCC site sends no CORS headers).
// Mirrors the /nccc-api proxy that vite.config.js provides in dev:
//   <worker>/PointsCalculations.php?action=...  ->  <NCCC Programs dir>/PointsCalculations.php?action=...

const UPSTREAM = "https://www.corvettesnccc.org/NCCCCompetitionDatabase/2026/Programs/";
const ALLOWED_ORIGINS = ["https://jhauswirth.github.io", "http://localhost:5173", "http://localhost:4173"];
const REGISTRATION_UPSTREAM = "https://www.corvettesnccc.org/NCCCOnlineRegistration/Programs/";
const ALLOWED_PAGES = ["/PointsCalculations.php", "/ListEventsForRegion.php"];
const REGISTRATION_PAGES = ["/ListEntrantsForRegistration.php"];

export default {
  async fetch(request) {
    const origin = request.headers.get("Origin");
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      Vary: "Origin",
    };

    if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: cors });
    const url = new URL(request.url);
    const isRegistration = REGISTRATION_PAGES.includes(url.pathname);
    if (!isRegistration && !ALLOWED_PAGES.includes(url.pathname)) return new Response("Not found", { status: 404, headers: cors });
    // Browsers always send Origin on cross-origin fetches; reject other sites.
    if (origin && !ALLOWED_ORIGINS.includes(origin)) return new Response("Forbidden", { status: 403, headers: cors });

    const upstream = await fetch((isRegistration ? REGISTRATION_UPSTREAM : UPSTREAM) + url.pathname.slice(1) + url.search, {
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    const headers = new Headers(cors);
    headers.set("Content-Type", upstream.headers.get("Content-Type") ?? "text/html");
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
