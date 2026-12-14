import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// В режиме разработки запросы /api уходят на backend (или на mock-сервер).
const apiTarget = process.env.VITE_API_TARGET ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": { target: apiTarget, changeOrigin: true } },
  },
  test: { environment: "node" },
});
