import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const PUBLIC_FILES = ["/manifest.webmanifest", "/icons/icon-192.png"];

/** Writes /sw.js with the names of this build's own files, so all of them can be kept on the device together. */
const serviceWorker = () => ({
  name: "service-worker",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    const files = [...Object.keys(bundle).filter((f) => !f.endsWith(".map")).map((f) => `/${f}`), ...PUBLIC_FILES].sort();
    const version = createHash("sha256");
    Object.values(bundle).forEach((f) => version.update(f.fileName).update(f.code ?? f.source));
    const source = readFileSync(new URL("./src/offline/sw.js", import.meta.url), "utf8")
      .replace("__FILES__", JSON.stringify(files)).replace("__VERSION__", JSON.stringify(version.digest("hex").slice(0, 12)));
    this.emitFile({ type: "asset", fileName: "sw.js", source });
  },
});

export default defineConfig({
  plugins: [react(), serviceWorker()],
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
