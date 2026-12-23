import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  root: "client",
  envDir: "..",
  base: process.env.VITE_DEMO ? "./" : "/",
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "auth", test: /[\\/]node_modules[\\/]@auth0[\\/]/ }],
        },
      },
    },
  },
  server: { proxy: { "/api": "http://localhost:5000" } },
});
