import assert from 'node:assert/strict'
import { writeReport } from './report.mjs'
import { ct, epicardial } from '../src/geometry.js'
import original from '../models/ct.json' with { type: 'json' }
ct.parts = [...original.parts, ...ct.parts]
const sub = (a, b) => a.map((v, i) => v - b[i]),
  dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
  cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
const eps = 1e-7
const triangles = (p) => {
  const read = (i) => p.p.slice(i * 3, i * 3 + 3),
    ts = []
  for (let i = 0; i < p.f.length; i += 3) {
    const t = p.f.slice(i, i + 3).map(read)
    const min = t[0].map((_, i) => Math.min(...t.map((v) => v[i]))),
      max = t[0].map((_, i) => Math.max(...t.map((v) => v[i])))
    ts.push({ t, min, max })
  }
  return ts
}
function crosses(a, b) {
  const v = sub(b[1], b[0]),
    w = sub(b[2], b[0])
  return a.some((start, i) => {
    const d = sub(a[(i + 1) % 3], start),
      p = cross(d, w),
      det = dot(v, p)
    if (Math.abs(det) < 1e-12) return false
    const r = sub(start, b[0]),
      q = cross(r, v),
      u = dot(r, p) / det,
      j = dot(d, q) / det,
      k = dot(w, q) / det
    return k > eps && k < 1 - eps && u > eps && j > eps && u + j < 1 - eps
  })
}
let degenerate = 0,
  faceCount = 0
const extra = epicardial().map(({ g }) => ({
  p: Array.from(g.attributes.position.array),
  f: Array.from(g.index.array),
}))
for (const p of [...ct.parts, ...extra]) {
  assert(p.p.every(Number.isFinite) && p.p.length % 3 === 0 && p.f.length % 3 === 0)
  assert(p.f.every((i) => Number.isInteger(i) && i >= 0 && i < p.p.length / 3))
  for (const { t } of triangles(p)) {
    const n = cross(sub(t[1], t[0]), sub(t[2], t[0]))
    if (dot(n, n) < 1e-16) degenerate++
  }
  faceCount += p.f.length / 3
}
function check(first, second) {
  const a = triangles(ct.parts.find((p) => p.id === first)),
    b = triangles(ct.parts.find((p) => p.id === second)).sort((x, y) => x.min[0] - y.min[0])
  let compared = 0,
    properIntersections = 0
  for (const x of a)
    for (const y of b) {
      if (y.min[0] > x.max[0]) break
      if (x.min.some((v, i) => v > y.max[i] || y.min[i] > x.max[i])) continue
      compared++
      if (crosses(x.t, y.t) || crosses(y.t, x.t)) properIntersections++
    }
  return { first, second, compared, properIntersections }
}
const pairs = [
  [5, 6],
  [25, 26],
  [25, 27],
  [25, 28],
].map((p) => check(...p))
const report = {
  case: ct.case,
  units: 'mm',
  faceCount,
  degenerateFaceCount: degenerate,
  pairs,
  scope:
    'CT roots 5 and 6, reconstructed aorta 25 against pulmonary trunk 26 and branches 27 and 28. Strict transverse intersections only. Excludes contact, coplanar overlap and moving geometry.',
}
await writeReport('geometry-check.json', report)
console.log(report)
for (const result of pairs) assert.equal(result.properIntersections, 0)
assert.equal(degenerate, 0)
