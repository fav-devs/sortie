import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'

/** Where the app serves the runtime. Matches EYE_ASSETS in src/lib/ai/eye.ts. */
const PUBLIC_PATH = 'ant-web'

const TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
}

/**
 * Serves the WebAssembly runtime for the Eye vision model. The npm package
 * holds the builds of 17 models (327 MB); this ships only the ones Eye runs.
 */
export function eyeAssets(): Plugin {
  const root = path.resolve('node_modules/@desert-ant-labs/ant-web')

  const files = () => {
    const all = fs.readdirSync(root, { recursive: true, encoding: 'utf8' })
    return all
      .map(file => file.split(path.sep).join('/'))
      .filter(
        file =>
          file === 'LICENSE.md' ||
          file === 'THIRD_PARTY_NOTICES.md' ||
          file === 'builds/cores.js' ||
          /^src\/.+\.js$/.test(file) ||
          /^builds\/\w+\/(antpar|eye|bridge-eye|runtime-eye)\.(js|wasm)$/.test(
            file
          )
      )
  }

  return {
    name: 'sortie-eye-assets',
    configureServer(server) {
      const served = new Set(files())
      server.middlewares.use(`/${PUBLIC_PATH}/`, (request, response, next) => {
        const file = (request.url ?? '').split('?')[0]?.replace(/^\//, '') ?? ''
        if (!served.has(file)) return next()
        response.setHeader(
          'Content-Type',
          TYPES[path.extname(file)] ?? 'text/plain'
        )
        fs.createReadStream(path.join(root, file)).pipe(response)
      })
    },
    generateBundle() {
      for (const file of files()) {
        this.emitFile({
          type: 'asset',
          fileName: `${PUBLIC_PATH}/${file}`,
          source: fs.readFileSync(path.join(root, file)),
        })
      }
    },
  }
}
