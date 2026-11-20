import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { sentryVitePlugin } from "@sentry/vite-plugin";


// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    ...(process.env.SENTRY_AUTH_TOKEN ? [sentryVitePlugin({ org: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT || 'myplug-website', authToken: process.env.SENTRY_AUTH_TOKEN, release: { name: process.env.VITE_APP_RELEASE }, sourcemaps: { filesToDeleteAfterUpload: ['dist/**/*.map'] } })] : []),
  ],
  build: { sourcemap: process.env.SENTRY_AUTH_TOKEN ? "hidden" : false },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
