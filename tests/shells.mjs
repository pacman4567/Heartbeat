import assert from 'node:assert/strict'
import { writeReport } from './report.mjs'
import { Vector3 } from 'three'
import { shells, shell } from '../src/shells.js'
import { epicardial, morph } from '../src/geometry.js'
import { physiology } from '../src/calculate.js'

const times = [0, 45, 125, 161, 205, 230, 330, 460, 495, 540, 654, 780, 800]
function check(g) {
  const p = g.attributes.position,
    f = g.index.array
  const edges = new Map()
  for (let i = 0; i < f.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = f[i + k],
        b = f[i + ((k + 1) % 3)]
      assert(a < p.count && b < p.count && a !== b)
      const key = Math.min(a, b) * p.count + Math.max(a, b)
      const e = edges.get(key) ?? { n: 0, sign: 0 }
      e.n++
      e.sign += a > b ? 1 : -1
      edges.set(key, e)
    }
  const irregular = [...edges.values()].filter((e) => e.n !== 2 || e.sign !== 0).length
  assert.equal(irregular, 0)
  morph(g)
  const [v, a] = g.morphAttributes.position
  const pos = p.clone(),
    A = new Vector3(),
    B = new Vector3(),
    C = new Vector3()
  let minArea = Infinity
  for (const time of times) {
    const { empty, atrial } = physiology(time)
    for (let i = 0; i < p.array.length; i++)
      pos.array[i] = p.array[i] * (1 - empty - atrial) + v.array[i] * empty + a.array[i] * atrial
    for (let i = 0; i < f.length; i += 3) {
      A.fromBufferAttribute(pos, f[i])
      B.fromBufferAttribute(pos, f[i + 1]).sub(A)
      C.fromBufferAttribute(pos, f[i + 2]).sub(A)
      minArea = Math.min(minArea, B.cross(C).length() / 2)
    }
  }
  assert(Number.isFinite(minArea) && minArea > 1e-10)
  return { vertices: p.count, faces: f.length / 3, edges: edges.size, irregular, minArea }
}
const result = { times, units: 'ms, mm²', surfaces: {}, coronary: [] }
for (const [key, data] of Object.entries(shells)) result.surfaces[key] = check(shell(data))
for (const { g } of epicardial()) result.coronary.push(check(g))
await writeReport('surface-check.json', result)
console.log(result.surfaces, result.coronary.length, 'closed coronary branches')
