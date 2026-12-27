import * as T from 'three'
import ct from '../models/landmarks.json' with { type: 'json' }
import vessels from '../models/vessels.json' with { type: 'json' }
import coronary from '../models/coronary.json' with { type: 'json' }
export function epicardial() {
  return coronary.map(({ id, points, r, tip }) => {
    const path = points.map(V)
    const c = new T.CatmullRomCurve3(path)
    const n = points.length,
      radial = 14
    const frames = c.computeFrenetFrames(n, false)
    const p = [],
      f = []
    for (let i = 0; i <= n; i++) {
      const center = c.getPointAt(i / n),
        scale = r + ((tip - r) * i) / n
      for (let j = 0; j < radial; j++) {
        const angle = (j * 2 * Math.PI) / radial
        p.push(
          ...center
            .clone()
            .addScaledVector(frames.normals[i], scale * Math.cos(angle))
            .addScaledVector(frames.binormals[i], scale * Math.sin(angle))
            .toArray(),
        )
        const a = i * radial + j,
          b = i * radial + ((j + 1) % radial)
        if (i < n) f.push(a, b, a + radial, b, b + radial, a + radial)
      }
    }
    for (const end of [0, n]) {
      const k = p.length / 3,
        sign = end ? 1 : -1
      p.push(
        ...c
          .getPointAt(end / n)
          .addScaledVector(frames.tangents[end], sign * (end ? tip : r) * 0.56)
          .toArray(),
      )
      for (let j = 0; j < radial; j++) {
        const a = end * radial + j,
          b = end * radial + ((j + 1) % radial)
        if (end) f.push(a, b, k)
        else f.push(b, a, k)
      }
    }
    const g = geometry({ p, f })
    return { id, g, anchor: c.getPointAt(0.48) }
  })
}
ct.parts = vessels.parts
Object.assign(ct.centers, vessels.centers)
ct.paths = vessels.paths
import guide from '../models/guide.json' with { type: 'json' }
export const V = (a) => new T.Vector3(...a),
  pt = (i) => V(ct.centers[i])
export const keys = [
  '',
  'lv',
  'rv',
  'la',
  'ra',
  'ao',
  'pt',
  'mv',
  'tv',
  'av',
  'pv',
  'la',
  'lspv',
  'lipv',
  'ripv',
  'rspv',
  'svc',
  'ivc',
  'la',
  'lspv',
  'lipv',
  'ripv',
  'rspv',
  'svc',
  'ivc',
  'ao',
  'pt',
  'rpa',
  'lpa',
  '',
  'lspv',
  'lipv',
  'ripv',
  'rspv',
  'svc',
  'ivc',
]
export const veins = keys.slice(12, 18),
  arteries = ['ao', 'pt', 'rpa', 'lpa']
export const palette = {
  lv: 0xd25951,
  rv: 0xb74450,
  la: 0xea8476,
  ra: 0xc77379,
  ao: 0xe24544,
  pt: 0x3886d2,
  rpa: 0x3886d2,
  lpa: 0x3886d2,
  svc: 0x356cc6,
  ivc: 0x356cc6,
  lspv: 0xf16d58,
  lipv: 0xf16d58,
  ripv: 0xf16d58,
  rspv: 0xf16d58,
}
// Only mix nearby surface normals. The source coordinates and the edges of openings stay fixed.
export function soften(g, passes = 3) {
  const f = g.index.array
  let a = g.attributes.normal.array,
    b = new Float32Array(a.length)
  for (let iter = 0; iter < passes; iter++) {
    for (let i = 0; i < a.length; i++) b[i] = a[i] * 5
    for (let i = 0; i < f.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const j = f[i + k] * 3,
          l = f[i + ((k + 1) % 3)] * 3
        let weight = a[j] * a[l] + a[j + 1] * a[l + 1] + a[j + 2] * a[l + 2]
        if (weight < 0.42) continue
        for (let h = 0; h < 3; h++) {
          b[j + h] += a[l + h] * weight
          b[l + h] += a[j + h] * weight
        }
      }
    for (let i = 0; i < b.length; i += 3) {
      const d = Math.hypot(b[i], b[i + 1], b[i + 2]) || 1
      for (let h = 0; h < 3; h++) a[i + h] = b[i + h] / d
    }
  }
  return g
}
export const valveIds = ['mv', 'tv', 'av', 'pv']
const { PI } = Math,
  clamp = (x) => Math.min(1, Math.max(0, x))
export function geometry({ p, f }) {
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(f)
  g.computeVertexNormals()
  return g
}
export function local(id, a, b, c) {
  const m = ct.planes[id]
  return V(m.center)
    .addScaledVector(V(m.u), a * m.radii[0])
    .addScaledVector(V(m.v), b * m.radii[1])
    .addScaledVector(V(m.normal), c)
}
export function leaflet(id, j, u, t, op) {
  const count = id === 7 ? 2 : 3,
    a = ((j + u) * 2 * PI) / count
  const r = 1 - t * (1 - 0.79 * op)
  const end = op * (id < 9 ? 12 : 8) + (1 - op) * 1.6
  const bulge = 1.6 * Math.sin(t * PI) * Math.sin(u * PI)
  return local(id, Math.cos(a) * r, Math.sin(a) * r, t * end + bulge)
}
export function valveGeometry(id, j, op, g) {
  const n = 20,
    m = 8
  if (!g) {
    let f = []
    for (let b = 1; b <= m; b++)
      for (let a = 1; a <= n; a++) {
        const k = b * (n + 1) + a
        f.push(k - n - 2, k - n - 1, k)
        if (b < m || op > 0) f.push(k - n - 2, k, k - 1)
      }
    g = geometry({ p: new Float32Array((m + 1) * (n + 1) * 3), f })
  }
  let pos = g.attributes.position
  for (let b = 0; b <= m; b++)
    for (let a = 0; a <= n; a++) {
      const p = leaflet(id, j, a / n, b / m, op)
      pos.setXYZ(b * (n + 1) + a, p.x, p.y, p.z)
    }
  pos.needsUpdate = true
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
export function annulus(id) {
  let m = ct.planes[id],
    g = geometry(guide),
    pos = g.attributes.position
  for (let i = 0; i < pos.count; i++)
    pos.setXYZ(i, ...local(id, pos.getX(i), pos.getY(i), pos.getZ(i) * m.radii[0]).toArray())
  g.computeVertexNormals()
  return g
}
const base = V(ct.sections.four.point),
  lateral = V(ct.sections.four.normal),
  up = V(ct.sections.four.up)
const rings = [7, 8, 9, 10, 12, 13, 14, 15, 16, 17].map((i) => pt(i))
export function deform(p, empty, atrial) {
  const offset = p.clone().sub(base),
    height = offset.dot(up)
  const d = Math.min(...rings.map((c) => c.distanceTo(p)))
  const x = clamp((d - 18) / 20),
    protect = x * x * (3 - 2 * x)
  const x2 = clamp((p.y - 34) / 23)
  const weight =
    (1 - x2 * x2 * (3 - 2 * x2)) *
    protect *
    (0.125 * empty * clamp((-height - 8) / 36) + 0.11 * atrial * clamp((height - 5) / 24))
  const radial = offset.addScaledVector(up, -height)
  return p.clone().addScaledVector(radial, -weight)
}
export function morph(g) {
  const pos = g.attributes.position
  g.morphAttributes.position = [0, 1].map((k) => {
    const attr = pos.clone()
    for (let i = 0; i < pos.count; i++)
      attr.setXYZ(i, ...deform(new T.Vector3().fromBufferAttribute(pos, i), 1 - k, k).toArray())
    return attr
  })
  g.morphAttributes.normal = g.morphAttributes.position.map((pos) => {
    const pose = new T.BufferGeometry().setIndex(g.index).setAttribute('position', pos)
    pose.computeVertexNormals()
    return soften(pose).attributes.normal
  })
}
export function chordPoint(id, j, k, op) {
  const u = (k + 0.5) / 4,
    tip = leaflet(id, j, u, 1, op)
  const vent = pt(id === 7 ? 1 : 2),
    side = Math.cos((2 * PI * (j + u)) / (id === 7 ? 2 : 3)) >= 0 ? 1 : -1
  const pap = local(id, 0.52 * side, 0, 23).lerp(vent, 0.28)
  return {
    tip,
    pap,
    base: pap.clone().lerp(vent, 0.27).addScaledVector(V(ct.planes[id].normal), 6),
  }
}
export { ct }

// A shared normal field keeps the pulmonary fork smooth across the three pickable parts.
export function pulmonaryNormals() {
  const p = [],
    f = [],
    index = new Map(),
    remap = new Map()
  for (const part of ct.parts.filter((a) => a.id >= 26 && a.id <= 28)) {
    const map = []
    for (let i = 0; i < part.p.length; i += 3) {
      const v = part.p.slice(i, i + 3),
        key = v.join(',')
      if (!index.has(key)) {
        index.set(key, p.length / 3)
        p.push(...v)
      }
      map.push(index.get(key))
    }
    remap.set(part.id, map)
    for (const k of part.f) f.push(map[k])
  }
  const merged = soften(geometry({ p, f })),
    normals = merged.attributes.normal
  return (part, g) => {
    const map = remap.get(part.id)
    if (map) map.forEach((v, i) => g.attributes.normal.copyAt(i, normals, v))
    return g
  }
}
