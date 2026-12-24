import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import {fileURLToPath} from 'node:url'
import {defineConfig} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'

export default defineConfig({
  // everything ends up inside one file, which is all the view command serves
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {alias: {'@': fileURLToPath(new URL('src', import.meta.url))}},
  build: {outDir: '../assets', emptyOutDir: false, rollupOptions: {input: 'view.html'}},
})
