import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { keys, epicardial } from './src/geometry.js'
import { shell, shells } from './src/shells.js'
import terms from './translations/anatomy.json' with { type: 'json' }

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend?.()
  }
}
const scene = new T.Scene()
scene.name = 'Heartbeat'
scene.userData = {
  author: 'Pac-Man',
  source: 'Rodero et al. (2021), https://doi.org/10.5281/zenodo.4590294',
  case: 18,
  sourceLicense: 'CC BY 4.0',
  description:
    'Reoriented and simplified CT surfaces with illustrative vessels. Static exterior in metres.',
}
const groups = ['Chambers and inlets', 'Arteries', 'Veins', 'Coronary branches'].map((name) => {
  const group = new T.Group()
  group.name = name
  scene.add(group)
  return group
})
function add(g, k, part, basis, color) {
  const o = new T.Mesh(
    g.scale(0.001, 0.001, 0.001),
    new T.MeshStandardMaterial({
      color,
      vertexColors: !!g.attributes.color,
      roughness: 0.83,
      side: T.DoubleSide,
    }),
  )
  o.name = terms[k].en + ' · ' + part
  o.userData = { structure: k, part, basis }
  groups[typeof part === 'string' ? 3 : part < 25 ? 0 : part < 30 ? 1 : 2].add(o)
}
const part = shells.exterior,
  whole = shell(part),
  byPart = new Map()
for (let i = 0; i < part.f.length; i += 3) {
  const [a, b, c] = part.f.slice(i, i + 3)
  const id = part.id[b] === part.id[c] ? part.id[b] : part.id[a]
  if (!byPart.has(id)) byPart.set(id, [])
  byPart.get(id).push(a, b, c)
}
// Split only the material groups. Matching points keep the same shading and positions.
for (const [id, faces] of byPart) {
  const index = new Map(),
    g = new T.BufferGeometry()
  for (const v of faces) if (!index.has(v)) index.set(v, index.size)
  g.setIndex(faces.map((i) => index.get(i)))
  for (const name of ['position', 'normal', 'color']) {
    const a = new T.BufferAttribute(new Float32Array(index.size * 3), 3)
    for (const [src, dest] of index) a.copyAt(dest, whole.attributes[name], src)
    g.setAttribute(name, a)
  }
  add(
    g,
    keys[id],
    id,
    id < 25 ? 'Smoothed CT wall' : 'Illustrative vessel joined to CT wall',
    0xffffff,
  )
}
for (const [i, { g, id }] of epicardial().entries())
  add(g, id, 'C' + (i + 1), 'Illustrative coronary course', 0xf88a65)
const data = await new GLTFExporter().parseAsync(scene, { binary: true })
const loaded = await new GLTFLoader().parseAsync(data, '')
assert.equal(loaded.scene.children.length, scene.children.length)
const all = loaded.scene.children.flatMap((group) => group.children)
assert.equal(
  all.length,
  groups.reduce((n, g) => n + g.children.length, 0),
)
for (const obj of all) {
  assert(obj.isMesh && obj.geometry.index.count > 0)
  for (const attr of ['position', 'normal'])
    assert(obj.geometry.attributes[attr].array.every(Number.isFinite))
}
const coords = new Map(),
  edges = new Map()
for (const o of loaded.scene.children.slice(0, 3).flatMap((g) => g.children)) {
  const p = o.geometry.attributes.position,
    f = o.geometry.index.array
  const ids = Array.from({ length: p.count }, (_, i) => {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].join(',')
    if (!coords.has(key)) coords.set(key, coords.size)
    return coords.get(key)
  })
  for (let i = 0; i < f.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = ids[f[i + k]],
        b = ids[f[i + ((k + 1) % 3)]],
        key = Math.min(a, b) * 1000000 + Math.max(a, b)
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
}
assert.equal(coords.size, part.id.length)
assert([...edges.values()].every((n) => n === 2))
await mkdir('outputs', { recursive: true })
await writeFile('outputs/Heartbeat.glb', Buffer.from(data))
console.log('Verified GLB round trip', all.length, 'meshes,', data.byteLength, 'bytes')
