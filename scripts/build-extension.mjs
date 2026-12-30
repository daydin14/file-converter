import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'dist-extension')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

function copyPdfjsAssets() {
  const source = join(root, 'node_modules/pdfjs-dist')
  const target = join(outDir, 'pdfjs')
  for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
    cpSync(join(source, folder), join(target, folder), { recursive: true })
  }
  // PDF JavaScript is not used. Leave the QuickJS runtime out of the package.
  for (const name of ['quickjs-eval.js', 'quickjs-eval.wasm']) {
    rmSync(join(target, 'wasm', name), { force: true })
  }
}

const manifest = JSON.parse(readFileSync(join(root, 'extension/manifest.json'), 'utf8'))
manifest.version = pkg.version
writeFileSync(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)

cpSync(join(root, 'extension/background.js'), join(outDir, 'background.js'))
cpSync(join(root, 'extension/theme.js'), join(outDir, 'theme.js'))
mkdirSync(join(outDir, 'icons'), { recursive: true })
cpSync(join(root, 'extension/icons'), join(outDir, 'icons'), { recursive: true })
copyPdfjsAssets()

if (!existsSync(join(outDir, 'extension.html'))) {
  throw new Error('Extension build did not produce extension.html')
}
if (!existsSync(join(outDir, 'panel.html'))) {
  throw new Error('Extension build did not produce panel.html')
}

const zipName = `file-converter-extension-${pkg.version}.zip`
const zipPath = join(root, zipName)
rmSync(zipPath, { force: true })
const zipped = spawnSync('zip', ['-r', '-q', zipPath, '.'], { cwd: outDir, stdio: 'inherit' })
if (zipped.status !== 0) {
  throw new Error('Could not zip the extension. Install zip and try again.')
}

console.log(`Wrote ${outDir}`)
console.log(`Wrote ${zipPath}`)
