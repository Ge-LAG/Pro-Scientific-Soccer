import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import pwa from "./scripts/pwa-plugin.mjs";

// En développement, l'API et le WebSocket sont relayés vers le serveur Node (port 8787).
export default defineConfig({
  plugins: [react(), pwa()],
  server: { port: 5173, proxy: { "/api": "http://localhost:8787", "/ws": { target: "ws://localhost:8787", ws: true } } },
  build: { outDir: "dist", chunkSizeWarningLimit: 1200 },
});
