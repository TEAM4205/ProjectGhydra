import react from '@vitejs/plugin-react'
import { readFileSync, readdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

// Cloudflare solo acepta archivos de hasta 25 MiB: el wasm (74 MB) y el sysroot (30 MB) del compilador
// no van en el build; compile.worker.ts los pide a jsDelivr (misma version exacta del paquete npm)
const BIG = /^(llvm\.core|llvm-resources)(-[^.]*)?\.(wasm|tar)$/
const yowaspVersion = JSON.parse(readFileSync(join(dirname(createRequire(import.meta.url).resolve('@yowasp/clang')), '../package.json'), 'utf8')).version

const dropToolchain = (): Plugin => ({
  name: 'drop-toolchain',
  apply: 'build',
  closeBundle() {
    const dir = join(import.meta.dirname, 'dist/assets')
    for (const f of readdirSync(dir)) if (BIG.test(f)) rmSync(join(dir, f))
  },
})

export default defineConfig({
  plugins: [react(), dropToolchain()],
  define: { __YOWASP_VERSION__: JSON.stringify(yowaspVersion) },
  // Spotify solo acepta 127.0.0.1 (no localhost) como redirect URI de desarrollo
  server: { host: '127.0.0.1' },
  // @yowasp/clang pide su wasm con new URL(..., import.meta.url): prebundlearlo rompería esas rutas
  optimizeDeps: { exclude: ['@yowasp/clang'] },
  worker: { format: 'es' },
})
