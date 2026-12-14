import { defineConfig } from 'vite'

// three.js goes in its own file. An app update then leaves it in the browser
// cache, and the app code stays small.
export default defineConfig({
  build: {
    // three.js alone is about 550 kB and cannot get smaller: the 3D preview
    // needs its WebGL renderer, which pulls in most of the library.
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }],
        },
      },
    },
  },
})
