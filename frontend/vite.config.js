import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import dotenv from 'dotenv'
import path from 'path'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Load .env from the project root
dotenv.config({ path: path.resolve(__dirname, '../.env') })

const urlPath = process.env.URLPATH || 'panel'
const projectToml = readFileSync(
  fileURLToPath(new URL('../pyproject.toml', import.meta.url)),
  'utf8',
)
const projectVersion = projectToml.match(/^version\s*=\s*"([^"]+)"/m)?.[1] || 'unknown'

export default defineConfig({
  plugins: [react()],
  base: `/${urlPath}/`,
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(projectVersion),
  },
  build: {
    outDir: 'dist',
  },
})