import { buildSync } from 'esbuild'
import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'

const legacyAssets = 'lib/amethyst/legacy/assets'
const publicAssets = 'public/amethyst'
copyFileSync(`${legacyAssets}/join.css`, `${publicAssets}/join.css`)
copyFileSync('lib/amethyst/join-runtime.jsx', `${publicAssets}/join.jsx`)

for (const assets of [publicAssets, legacyAssets]) {
  buildSync({
    entryPoints: ['scripts/amethyst-join-entry.jsx'],
    alias: {
      'amethyst-join-tweaks': resolve(assets, 'tweaks-panel.jsx'),
      'amethyst-join-page': resolve(assets, 'join.jsx'),
    },
    bundle: true,
    minify: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    outfile: `${assets}/join-runtime.js`,
  })
}
