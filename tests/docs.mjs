import { readdir, readFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = resolve('.')
const docs = [
  'README.md',
  'README.fa.md',
  'CONTRIBUTING.md',
  'OPEN.md',
  ...(await readdir('docs'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => join('docs', name)),
]
let links = 0
for (const file of docs) {
  const md = await readFile(file, 'utf8')
  for (const match of md.matchAll(/\]\(([^)\s]+)\)/g)) {
    const url = match[1].split('#')[0]
    if (!url || /^https?:/.test(url)) continue
    const path = relative(root, resolve(dirname(file), decodeURIComponent(url)))
    assert(!path.startsWith('..'), file + ' refers outside the repository')
    let folder = root
    for (const name of path.split(/[\\/]/)) {
      assert(
        (await readdir(folder)).includes(name),
        'Missing or incorrectly capitalized link in ' + file + ': ' + url,
      )
      folder = join(folder, name)
    }
    links++
  }
}
console.log(links, 'local documentation links and images checked')
