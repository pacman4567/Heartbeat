import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { createHash } from 'node:crypto'

const files = [
  'outputs/Heartbeat.html',
  'outputs/Heartbeat.glb',
  'docs/CREDITS.md',
  'licenses/Three-MIT.txt',
  'licenses/Vazirmatn-OFL.txt',
  'OPEN.md',
]
const hashes = []
for (const src of files) {
  const name = src.replace(/^outputs\//, '').replace('OPEN.md', 'README.md')
  const dest = join('release', name)
  await mkdir(dirname(dest), { recursive: true })
  await copyFile(src, dest)
  const data = await readFile(dest)
  if (!data.length) throw Error('Empty file: ' + src)
  hashes.push(createHash('sha256').update(data).digest('hex') + '  ' + name)
}
await writeFile('release/SHA256SUMS', hashes.join('\n') + '\n')
console.log('Offline files and SHA-256 checksums in release/')
