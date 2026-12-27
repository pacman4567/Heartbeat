import fs from 'node:fs/promises'
import { build } from 'esbuild'
const text = (p) => fs.readFile(p, 'utf8')
const bytes = (p) => fs.readFile(p)
const html = await text('src/index.html')
let css = await text('materials/heartbeat.css')
const face = await text('node_modules/@fontsource-variable/vazirmatn/index.css')
css =
  (
    await Promise.all(
      face
        .match(/@font-face\s*\{[^}]+\}/g)
        .filter((s) => !/latin-ext/.test(s))
        .map(async (block) => {
          const f = block.match(/url\(\.\/files\/([^)]*)\)/)[1]
          return block.replace(
            /url\(\.\/files\/[^)]*\)/,
            `url(data:font/woff2;base64,${(await bytes('node_modules/@fontsource-variable/vazirmatn/files/' + f)).toString('base64')})`,
          )
        }),
    )
  ).join('\n') + css
const result = await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  target: 'es2022',
  legalComments: 'inline',
})
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
let still
try {
  still = 'data:image/png;base64,' + (await bytes('docs/fallback.png')).toString('base64')
} catch {
  still =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><path fill="#c86466" d="M60 32C44 3 5 19 12 49c5 18 25 40 48 60 23-20 43-42 48-60 7-30-32-46-48-17Z"/><path fill="none" stroke="#ffdedb" stroke-width="3" d="M22 62h21l8-15 9 30 8-15h30"/></svg>',
    )
}
const notices = await Promise.all(
  ['Three-MIT', 'Vazirmatn-OFL'].map((f) => text('licenses/' + f + '.txt')),
)
const legal = '<script type="text/plain" id="licenses">' + notices.join('\n') + '</script>'
const output = html
  .replace('</body>', () => legal + '</body>')
  .replace('%%CSS%%', () => css)
  .replace('%%STILL%%', () => still)
  .replace('%%JS%%', () => js)
for (const p of ['dist', 'outputs']) await fs.mkdir(p, { recursive: true })
await Promise.all(['dist/index.html', 'outputs/Heartbeat.html'].map((p) => fs.writeFile(p, output)))
console.log(
  `${(Buffer.byteLength(output) / 1048576).toFixed(2)} MiB, bundled CSS, fonts, viewer and mesh`,
)
