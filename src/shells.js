import * as T from 'three'
import { keys, palette, geometry, soften } from './geometry.js'
import exterior from '../models/exterior.json' with { type: 'json' }
import backing from '../models/backing.json' with { type: 'json' }
import four from '../models/four.json' with { type: 'json' }
import short from '../models/short.json' with { type: 'json' }

export const shells = { exterior, backing, four, short }
const colors = keys.map((key) => new T.Color(palette[key] ?? 0xb9595a))
const rim = new T.Color(0xf69580)
export function tint(g, part, focus) {
  const a = g.attributes.color
  const col = new T.Color()
  const src = a.array
  for (let i = 0; i < part.id.length; i++) {
    const id = part.id[i]
    col.copy(colors[id])
    if (part === four && id === 35) {
      const depth = Math.max(0, Math.min(1, (-part.p[3 * i + 1] - 16) / 16))
      col.multiplyScalar(1 - 0.8 * depth)
    }
    if (focus && keys[id] !== focus) col.multiplyScalar(0.47)
    if (part.rim) col.lerp(rim, part.rim[i] / 255)
    col.toArray(src, 3 * i)
  }
  // Mix vertex colors across the join without splitting or offsetting the surface.
  const f = g.index.array,
    b = new Float32Array(src.length),
    sum = new Float32Array(a.count)
  for (let pass = 0; pass < (part === exterior ? 5 : 2); pass++) {
    b.fill(0)
    sum.fill(0)
    for (let i = 0; i < f.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const j = f[i + k],
          l = f[i + ((k + 1) % 3)]
        sum[j]++
        for (let h = 0; h < 3; h++) b[j * 3 + h] += src[l * 3 + h]
      }
    for (let j = 0; j < a.count; j++)
      if (sum[j])
        for (let h = 0; h < 3; h++) {
          const i = j * 3 + h
          src[i] = 0.46 * src[i] + (0.54 * b[i]) / sum[j]
        }
  }
  a.needsUpdate = true
}
export function shell(part) {
  const g = soften(geometry(part), 2)
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(part.id.length * 3), 3))
  tint(g, part)
  return g
}

// Limit pointer and label rays to nearby triangles, including both contraction poses.
export function indexPicking(o) {
  const g = o.geometry,
    idx = g.index.array,
    p = g.attributes.position
  const poses = [p, ...g.morphAttributes.position],
    cells = new Map()
  const point = new T.Vector3()
  for (let i = 0; i < idx.length; i += 3) {
    point.fromBufferAttribute(p, idx[i]).divideScalar(13).floor()
    const key = point.x + 32 * point.y + 1024 * point.z
    if (!cells.has(key)) cells.set(key, { box: new T.Box3(), faces: [] })
    const cell = cells.get(key)
    for (let k = i; k < i + 3; k++) {
      cell.faces.push(idx[k])
      for (const pos of poses) cell.box.expandByPoint(point.fromBufferAttribute(pos, idx[k]))
    }
  }
  let start = 0
  for (const c of cells.values()) {
    c.box.expandByScalar(0.6)
    c.start = start
    c.count = c.faces.length
    idx.set(c.faces, start)
    start += c.count
    delete c.faces
  }
  const local = new T.Ray(),
    inv = new T.Matrix4()
  o.raycast = function (raycaster, result) {
    local.copy(raycaster.ray).applyMatrix4(inv.copy(this.matrixWorld).invert())
    try {
      for (const c of cells.values())
        if (local.intersectsBox(c.box)) {
          g.setDrawRange(c.start, c.count)
          T.Mesh.prototype.raycast.call(this, raycaster, result)
        }
    } finally {
      g.setDrawRange(0, Infinity)
    }
  }
}
