import {resolve} from 'node:path'

import react from '@vitejs/plugin-react'
import {defineConfig, externalizeDepsPlugin} from 'electron-vite'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin({exclude: ['@devpulse-tools/protocol']})],
  },
  preload: {
    plugins: [externalizeDepsPlugin({exclude: ['@devpulse-tools/protocol']})],
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer'),
      },
    },
    plugins: [react()],
  },
})
