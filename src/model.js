import * as T from 'three'
import {
  ct,
  V,
  pt,
  keys,
  valveIds,
  local,
  geometry,
  annulus,
  leaflet,
  chordPoint,
  valveGeometry,
  morph,
  deform,
} from './geometry.js'
import { shell, shells, tint, indexPicking } from './shells.js'
import { surface } from '../materials/surface.js'
import { pulmonaryNormals, soften, palette, veins, arteries, epicardial } from './geometry.js'
export function createHeart(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  })
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-100, 100, 100, -100, 0.5, 1000),
    root = new T.Group()
  scene.add(root, new T.HemisphereLight(0xfffaf4, 0xc0adac, 1.18))
  const lights = [
    [-2, 4, 4, 0xffeee0, 2.1],
    [4, 2, 1, 0xaccbee, 1.35],
    [-2, 4, -3, 0xffb7a4, 2],
  ]
  const lightGroup = new T.Group()
  for (let [x, y, z, col, k] of lights) {
    let l = new T.DirectionalLight(col, k)
    l.position.set(x, y, z)
    lightGroup.add(l)
  }
  scene.add(lightGroup)
  const surfaces = [],
    valves = [],
    fibers = [],
    flows = [],
    anchors = {},
    targets = [],
    chords = [],
    ray = new T.Raycaster()
  const mesh = (g, m, id) => {
    let o = new T.Mesh(g, m)
    o.name = id
    o.userData.id = id
    root.add(o)
    targets.push(o)
    return o
  }
  const simple = (color) =>
    new T.MeshPhongMaterial({ color, specular: 0x37302b, shininess: 19, side: T.DoubleSide })
  const basic = (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide })
  const dot = (p, r, c, id) => {
    let o = mesh(new T.SphereGeometry(r, 16, 12), basic(c), id)
    o.position.copy(p)
    return o
  }
  const tube = (path, r, m, id) =>
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path), 24, r, 8), m, id)
  const align = pulmonaryNormals()
  for (const part of ct.parts) {
    const n = part.id,
      k = keys[n]
    const g = align(part, soften(geometry(part)))
    const o = mesh(g, surface(palette[k]), k)
    surfaces.push({ o, k, n })
  }
  const bodies = new Map()
  function bodyFor(key) {
    if (!bodies.has(key)) {
      const part = shells[key],
        g = shell(part)
      morph(g)
      const m = surface(key === 'backing' ? 0x83515b : 0xffffff)
      m.vertexColors = key !== 'backing'
      const o = mesh(g, m, key)
      indexPicking(o)
      o.userData.labels = part.id
      bodies.set(key, o)
    }
    return bodies.get(key)
  }
  function hitName(hit) {
    if (!hit) return
    const labels = hit.object.userData.labels
    if (!labels) return hit.object.name
    const { a, b, c } = hit.face
    return keys[labels[b] === labels[c] ? labels[b] : labels[a]]
  }
  for (let i = 1; i <= 17; i++) if (i !== 11) anchors[keys[i]] = pt(i)
  for (let i of [25, 26, 27, 28, 30, 31, 32, 33, 34, 35]) anchors[keys[i]] = pt(i)
  anchors.ao = V(ct.paths.ao[Math.floor(ct.paths.ao.length * 0.37)])
  anchors.pt = V(ct.paths.pt[2])
  anchors.rpa = V(ct.paths.rpa.at(-4))
  anchors.lpa = V(ct.paths.lpa.at(-4))
  const coronary = epicardial().map(({ g, id, anchor }) => {
    morph(g)
    anchors[id] ??= anchor
    return mesh(g, simple(0xff7850), id)
  })
  for (let i = 7; i <= 10; i++) {
    const id = keys[i],
      ring = mesh(annulus(i), simple(0xffc7a6), id),
      leaves = []
    for (let j = 0; j < (i === 7 ? 2 : 3); j++) {
      const o = mesh(valveGeometry(i, j, 1), simple(j % 2 ? 0xf9dfc2 : 0xffeed9), id)
      leaves.push(o)
      if (i <= 8)
        for (let k = 0; k < 4; k++) {
          const c = chordPoint(i, j, k, 0)
          const thread = mesh(new T.CylinderGeometry(0.17, 0.18, 1, 6), simple(0xffe6c1), id)
          const muscle = mesh(new T.CylinderGeometry(0.86, 2.5, 1, 9), simple(0xc95a48), id)
          chords.push({ i, j, k, thread, muscle })
        }
    }
    valves.push({ i, id, ring, leaves })
  }
  const gold = 0xffd172,
    pulse = 0xffffdc,
    net = []
  function wire(id, path, a, b, r = 0.56) {
    const c = new T.CatmullRomCurve3(path)
    const o = tube(path, r, basic(gold), id),
      d = dot(path[0], 1.45, pulse, id)
    net.push({ o, d, c, a, b })
    anchors[id] ??= c.getPoint(0.55)
  }
  const sa = pt(16).lerp(pt(4), 0.25),
    avn = pt(8).lerp(pt(9), 0.47),
    his = avn.clone().lerp(pt(7), 0.53),
    fork = his.clone().lerp(pt(2), 0.53)
  anchors.sa = sa
  anchors.avn = avn
  anchors.his = his
  const nodes = [dot(sa, 2.2, gold, 'sa'), dot(avn, 2, gold, 'avn')]
  for (let k = -1; k <= 1; k++) wire('sa', [sa, pt(4).add(V([4 * k, 6, 8 * k])), avn], 1, 82, 0.31)
  wire('sa', [sa, pt(3).add(V([0, 5, 0])), pt(7)], 14, 90, 0.33)
  wire('his', [avn, his, fork], 126, 153, 0.85)
  for (let i = 1; i <= 2; i++) {
    const apex = V(ct.apex).lerp(pt(i), i === 1 ? 0.26 : 0.48),
      key = i === 1 ? 'lbb' : 'rbb'
    const end = apex.clone().lerp(fork, 0.17)
    wire(key, [fork, pt(i).lerp(fork, 0.35), end], 151, 180, 0.7)
    for (let j = -3; j <= 3; j++)
      wire(
        'purk',
        [end, apex.clone().add(V([j, 0, 1.6 * j])), pt(i).add(V([j * 3, -7, 4 * j]))],
        178,
        218,
        0.32,
      )
  }
  const arrow = (path, id, group, color) => {
    let c = new T.CatmullRomCurve3(path)
    for (let j = 0; j < 2; j++) {
      let o = mesh(new T.ConeGeometry(1.55, 4.7, 24), basic(color), id)
      o.material.transparent = true
      o.material.depthWrite = false
      flows.push({ c, o, group, j })
    }
  }
  for (let i = 7; i <= 10; i++) {
    const color = i === 7 || i === 9 ? 0xffaaa0 : 0x98ccff
    arrow(
      [local(i, 0, 0, i < 9 ? -14 : -9), pt(i), local(i, 0, 0, i < 9 ? 18 : 8)],
      keys[i],
      i < 9 ? 'av' : 'sl',
      color,
    )
  }
  const axis = V([0, 1, 0]),
    rod = (o, a, b) => {
      let d = b.clone().sub(a)
      o.position.copy(a).lerp(b, 0.5)
      o.scale.y = d.length()
      o.quaternion.setFromUnitVectors(axis, d.normalize())
    }
  const stream = []
  for (const [key, path] of Object.entries(ct.paths)) {
    const vein = Number.isFinite(+key),
      id = vein ? keys[key] : key
    const curve = new T.CatmullRomCurve3((vein ? [...path].reverse() : path).map(V))
    const m = basic(['ao', 'lspv', 'lipv', 'ripv', 'rspv'].includes(id) ? 0xffede2 : 0xc2f4ff)
    m.depthTest = false
    m.depthWrite = false
    m.transparent = true
    const o = mesh(new T.ConeGeometry(1.95, 5.6, 14), m, id)
    o.renderOrder = 8
    stream.push({ curve, id, vein, o })
  }
  const presets = {
    normal: { normal: [0.32, 0.19, 1], up: [0, 1, 0], point: [0, 23, 0], size: 188 },
    vessels: { normal: [0.07, 0.23, 1], up: [0, 1, 0], point: [-6, 57, -12], size: 148 },
    veins: { normal: [0.05, 0.14, -1], up: [0, 1, 0], point: [-10, 9, -22], size: 161 },
    four: { ...ct.sections.four, size: 161 },
    short: { ...ct.sections.short, size: 123 },
    valves: { normal: [-0.49, 0.85, 0.11], up: [-0.12, 0.06, -1], point: [-12, 9, -2], size: 111 },
    electric: { ...ct.sections.four, size: 166 },
  }
  const state = { mode: 'four', id: 'lv', focus: false, zoom: 1, dx: 0, dy: 0, yaw: 0, pitch: 0 }
  let current,
    camR,
    camU,
    camF,
    w,
    h,
    cache,
    alive = [],
    prevMode
  function setup() {
    let { id, mode, focus, yaw, pitch, dx, dy, zoom, layer } = state,
      pr = presets[mode === 'vessels' && layer === 'veins' ? 'veins' : mode]
    const vascular = mode === 'vessels',
      returning = layer === 'veins'
    const heartSurface = vascular && layer === 'coronary'
    let n = V(pr.normal).normalize(),
      u = V(pr.up).normalize(),
      center = V(pr.point),
      size = pr.size
    if (heartSurface) {
      n = V([0.1, 0.07, 1]).normalize()
      u = V([0, 1, 0])
      center = V([1, 0, 9])
      size = 143
    }
    if (mode === 'normal') {
      center = V([0, 32, 0])
      size = 201
    }
    if (mode === 'four' || mode === 'electric') center.addScaledVector(u, -9)
    if (vascular && !returning && !heartSurface) {
      size = 157
      center = V([-5, 65, -10])
    }
    if (focus && anchors[id]) {
      center = anchors[id].clone()
      if (valveIds.includes(id)) {
        let m = ct.planes[keys.indexOf(id)]
        n = V(m.normal).multiplyScalar(-1)
        u = V(m.v)
        size = 58
      } else if (heartSurface) {
        size = 91
      } else if (vascular) {
        const box = new T.Box3()
        for (let { o, k } of surfaces)
          if (k === id) {
            o.geometry.computeBoundingBox()
            box.union(o.geometry.boundingBox)
          }
        center = box.getCenter(new T.Vector3())
        size = Math.max(54, box.getSize(new T.Vector3()).length() * 1.17)
        if (id === 'rpa') n = V([0.05, 0.54, -1]).normalize()
      } else size = mode === 'electric' ? 113 : 109
    }
    let r = u.clone().cross(n).normalize()
    u = n.clone().cross(r).normalize()
    n.applyAxisAngle(u, yaw)
    r.applyAxisAngle(u, yaw)
    n.applyAxisAngle(r, pitch)
    u.applyAxisAngle(r, pitch)
    const span = size / zoom,
      px = span / Math.min(w, h)
    center.addScaledVector(r, -dx * px).addScaledVector(u, dy * px)
    camR = r
    camU = u
    camF = n
    camera.position.copy(center).addScaledVector(n, 400)
    camera.up.copy(u)
    camera.lookAt(center)
    camera.right = (px * w) / 2
    camera.left = -camera.right
    camera.top = (px * h) / 2
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    lightGroup.quaternion.copy(camera.quaternion)
    const cut =
      (mode === 'four' || mode === 'short' || mode === 'electric') &&
      !(focus && valveIds.includes(id))
    const hash = [mode, id, focus, layer].join('.')
    if (hash !== prevMode) {
      prevMode = hash
      const key = heartSurface
        ? 'backing'
        : vascular
          ? null
          : mode === 'normal'
            ? 'exterior'
            : mode === 'short'
              ? 'short'
              : mode === 'valves'
                ? 'backing'
                : 'four'
      for (const o of bodies.values()) o.visible = false
      if (key) {
        const o = bodyFor(key),
          m = o.material
        o.visible = true
        const faint = mode === 'valves' || mode === 'electric'
        m.transparent = faint
        m.opacity = mode === 'valves' ? 0.06 : mode === 'electric' ? 0.22 : 1
        m.side = faint ? T.FrontSide : T.DoubleSide
        m.depthWrite = !faint
        if (key !== 'backing') tint(o.geometry, shells[key], focus && !faint ? id : null)
        m.needsUpdate = true
      }
      for (const { o, k } of surfaces) {
        const vessel = (returning ? veins : arteries).includes(k)
        const faint = focus && id !== k
        o.visible = vascular && !heartSurface && vessel
        const m = o.material
        m.transparent = faint
        m.opacity = faint ? 0.115 : 1
        m.depthWrite = !faint
        m.side = faint ? T.FrontSide : T.DoubleSide
        m.needsUpdate = true
      }
      for (let { i, id: vid, ring, leaves } of valves) {
        for (let o of [ring, ...leaves])
          o.visible =
            !vascular &&
            mode !== 'normal' &&
            mode !== 'short' &&
            mode !== 'electric' &&
            (!cut || i < 9) &&
            (!focus || !valveIds.includes(id) || vid === id)
      }
      for (let c of chords)
        c.thread.visible = c.muscle.visible = valves[c.i - 7].ring.visible && mode !== 'valves'
      for (let o of nodes) o.visible = mode === 'electric'
      for (let o of coronary) {
        o.visible = heartSurface || mode === 'normal'
        o.material.color.set(
          heartSurface ? (focus && id !== o.name ? 0x9b6871 : 0xff9a5d) : 0xf88a65,
        )
      }
    }
  }
  function render(s) {
    current = s
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (!w || !h) return
    let dpr = Math.min(2, Math.max(devicePixelRatio, w * h < 620000 ? 1.5 : 1))
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
    }
    setup()
    for (const o of bodies.values())
      if (o.visible) {
        o.morphTargetInfluences[0] = s.empty
        o.morphTargetInfluences[1] = s.atrial
      }
    for (let o of coronary) {
      o.morphTargetInfluences[0] = s.empty
      o.morphTargetInfluences[1] = s.atrial
    }
    if (cache !== s.avAngle + ' ' + s.slAngle) {
      cache = s.avAngle + ' ' + s.slAngle
      for (let { i, leaves } of valves)
        leaves.forEach((o, j) => valveGeometry(i, j, i < 9 ? s.avAngle : s.slAngle, o.geometry))
      for (let { i, j, k, thread, muscle } of chords) {
        const { tip, pap, base } = chordPoint(i, j, k, s.avAngle)
        rod(thread, tip, pap)
        rod(muscle, pap, base)
      }
    }
    for (const { o, d, c, a, b } of net) {
      o.visible = state.mode === 'electric'
      d.visible = o.visible && s.t >= a && s.t <= b
      if (d.visible) d.position.copy(c.getPointAt((s.t - a) / (b - a)))
      o.material.color.set(d.visible ? pulse : gold)
    }
    nodes[1].material.color.set(s.t >= 82 && s.t < 126 ? pulse : gold)
    for (let { o, c, j, group } of flows) {
      o.visible =
        s.flow &&
        !!s[group] &&
        valves[keys.indexOf(o.name) - 7].ring.visible &&
        state.mode !== 'normal'
      if (o.visible) {
        let t = ((group === 'av' ? ((s.t + 260) % 800) / 440 : (s.t - 230) / 230) + j * 0.5) % 1
        o.position.copy(c.getPointAt(t))
        o.quaternion.setFromUnitVectors(axis, c.getTangentAt(t))
        const blend = Math.min(s[group + 'Angle'], t * 6, (1 - t) * 6)
        o.material.opacity = blend * blend * (3 - 2 * blend)
        o.scale.setScalar(0.78 + 0.22 * o.material.opacity)
      }
    }
    for (const { curve, id, vein, o } of stream) {
      o.visible =
        ((state.mode === 'normal' && (id === 'ao' || id === 'pt')) ||
          (state.mode === 'vessels' &&
            state.layer !== 'coronary' &&
            vein === (state.layer === 'veins'))) &&
        s.flow &&
        (!state.focus || id === state.id) &&
        (vein || !!s.sl)
      if (o.visible) {
        const phase = (s.t - 230) / 230
        const t = vein
          ? s.t / 800
          : id === 'pt'
            ? phase / 0.55
            : id === 'rpa' || id === 'lpa'
              ? (phase - 0.43) / 0.57
              : phase
        if (t < 0 || t > 1) {
          o.visible = false
          continue
        }
        o.position.copy(curve.getPointAt(t))
        o.quaternion.setFromUnitVectors(axis, curve.getTangentAt(t))
        const edge = Math.min(1, t * 7, (1 - t) * 7)
        o.material.opacity = edge * edge * (3 - 2 * edge)
        o.scale.setScalar(0.78 + 0.22 * o.material.opacity)
        const p = o.position.clone().project(camera)
        ray.setFromCamera(p, camera)
        const front =
          state.mode === 'normal'
            ? ray.intersectObject(bodies.get('exterior'), false)[0]
            : ray.intersectObjects(
                surfaces.filter(({ o }) => o.visible && !o.material.transparent).map(({ o }) => o),
                false,
              )[0]
        if (
          front &&
          hitName(front) !== id &&
          front.distance < camera.position.clone().sub(o.position).dot(camF)
        ) {
          const neighbor =
            ['pt', 'rpa', 'lpa'].includes(id) && ['pt', 'rpa', 'lpa'].includes(hitName(front))
          if (!neighbor) o.visible = false
        }
      }
    }
    renderer.render(scene, camera)
    alive = targets.filter((o) => o.visible && !o.material.transparent)
  }
  function hit(x, y) {
    ray.setFromCamera(new T.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), camera)
    return ray.intersectObjects(alive, false)[0]
  }
  function project(id, test = true) {
    if (!anchors[id]) return null
    let v = state.mode === 'normal' && id === 'lv' ? V([57.28, -15.49, 32.42]) : anchors[id].clone()
    if (['lv', 'rv', 'la', 'ra', 'lad', 'rca'].includes(id))
      v = deform(v, current.empty, current.atrial)
    const p = v.clone().project(camera),
      x = ((p.x + 1) * w) / 2,
      y = ((1 - p.y) * h) / 2
    if (x <= 4 || x >= w - 4 || y <= 4 || y >= h - 4) return null
    const nearest = test ? hit(x, y) : null
    const hidden =
      nearest &&
      hitName(nearest) !== id &&
      nearest.distance < camera.position.clone().sub(v).dot(camF) - 3
    return { x, y, hidden: !!hidden }
  }
  return {
    root,
    state,
    render,
    project,
    pick: (x, y) => hitName(hit(x, y)),
    orientation: () => [camR.x, camU.x, camF.x],
  }
}
