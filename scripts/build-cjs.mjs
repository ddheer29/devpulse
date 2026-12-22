import {readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

const distCjsDir = 'dist-cjs'
const distDir = 'dist'

for (const file of readdirSync(distCjsDir)) {
  if (!file.endsWith('.js')) continue
  const raw = readFileSync(join(distCjsDir, file), 'utf8')
  const rewritten = raw.replace(
    /require\("(\.\/[^"]+)"\)/g,
    (_match, relPath) => `require("${relPath}.cjs")`,
  )
  writeFileSync(join(distDir, file.replace(/\.js$/, '.cjs')), rewritten, 'utf8')
}

rmSync(distCjsDir, {recursive: true, force: true})
