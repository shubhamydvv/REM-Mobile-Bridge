import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "zustand"],
          "motion-vendor": ["framer-motion", "lucide-react"],
          "three-core": ["three"],
          "three-fiber": ["@react-three/fiber", "@react-three/drei"],
        },
      },
    },
  },
});
