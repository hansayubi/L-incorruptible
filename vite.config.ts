import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { adminApi } from "./server/admin-api.ts";

export default defineConfig({
  plugins: [react(), tailwindcss(), adminApi()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // Dev server dikunci ke localhost: mode admin hanya bisa dibuka dari laptop ini.
  server: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
    watch: { ignored: ["**/private/**"] },
  },
  preview: { host: "127.0.0.1", port: 3000 },
});
