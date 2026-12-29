import { defineConfig, normalizePath } from "vite";
import purr from "@purrnet/vite";

// purr() builds the game into src/game when the dev server starts and on each save. Errors show over the page.
export default defineConfig({
  publicDir: 'static', // Path from "root" to static assets (files that are served as they are)
  server: {
    open: true,
    host: true // Open to local network and display URL
  },
  plugins: [
    purr(),
    { // Minimalist plugin to reload the page on file change in ./static/
      name: 'reload-on-static-change',
      configureServer(server) {
        server.watcher.on('all', (event, file) => {
          if (normalizePath(file).startsWith(server.config.publicDir))
            server.ws.send({ type: 'full-reload' })
        })
      }
    }
  ]
});
