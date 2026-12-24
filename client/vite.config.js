import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Personal English Coach (.NET API) — proxied under the same origin so
      // its httpOnly refresh-token cookie is stored against localhost:5173,
      // not localhost:5080. No path rewrite: PEC's own refresh cookie is
      // scoped to path=/api/v1/auth by the server, so the browser-visible
      // path must stay /api/v1/... verbatim or that cookie's path scope
      // never matches later requests and the browser silently drops it.
      "/api/v1": {
        target: process.env.ENGLISH_API_URL || "http://localhost:5080",
        changeOrigin: true,
      },
      // SkillArena (.NET API) — no auth/cookies involved (single local learner,
      // see SkillArena.Domain.LocalLearner), so a path rewrite is safe here
      // unlike the PEC proxy above.
      "/api/learning": {
        target: "http://localhost:5237",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/learning/, "/api"),
      },
      // TaskFlow's own API (Node/Express) — everything else under /api/*
      "/api": {
        target: process.env.TASKFLOW_API_URL || "http://localhost:5001",
        changeOrigin: true,
      },
    },
  },
});
