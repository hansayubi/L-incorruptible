import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { adminApi } from "./server/admin-api.ts";
import { cvPdfDev } from "./server/cv-dev.ts";

export default defineConfig({
  plugins: [react(), tailwindcss(), adminApi(), cvPdfDev()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // Dev server dikunci ke localhost: mode admin hanya bisa dibuka dari laptop ini.
  // Port 411 (bukan `0411`: angka berawalan 0 dibaca sebagai oktal).
  server: {
    host: "localhost",
    port: 411,
    strictPort: true,
    watch: { ignored: ["**/private/**"] },
  },
  preview: { host: "localhost", port: 411, strictPort: true },
});
