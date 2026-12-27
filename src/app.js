import { createHeart } from './model.js'
import { steps, physiology, signals } from './calculate.js'
import { icon } from './icons.js'
import { ui, phases } from '../translations/ui.js'
import anatomy from '../translations/anatomy.json'
import { veins, arteries } from './geometry.js'
const $ = (id) => document.getElementById(id),
  q = (s) => [...document.querySelectorAll(s)]
const node = (tag, text) => {
  const o = document.createElement(tag)
  if (text != null) o.textContent = text
  return o
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let lang = 'fa'
try {
  if (localStorage.heartbeatLanguage === 'en') lang = 'en'
} catch {}
let t = 330,
  playing = false,
  flow = true,
  names = true,
  pan = false,
  mode = 'normal',
  id = 'ao',
  layer = 'arteries',
  page = null,
  routeKey = 'body',
  routeCount = 1,
  model = null,
  previous = null,
  dirty = true,
  last = 0,
  lastRender = 0,
  lastLabel = 0
const camera = { zoom: 1, yaw: 0, pitch: 0, dx: 0, dy: 0, focus: false }
const resetCamera = () => Object.assign(camera, { zoom: 1, yaw: 0, pitch: 0, dx: 0, dy: 0 })
const tr = (k) => ui[k]?.[lang === 'fa' ? 0 : 1] ?? k,
  title = (k) => anatomy[k]?.[lang] ?? tr(k)
const phase = (i) => (lang === 'fa' ? steps[i].slice(2) : phases[i])
const fmt = (x) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(x)
const clock = () => `${fmt(t)} ${tr('ms')}`
const attr = (e, k) => {
  e.setAttribute('aria-label', tr(k))
  if (e.tagName === 'BUTTON') e.title = tr(k)
}
const pressed = (e, v) => e.setAttribute('aria-pressed', String(v))
const update = () => {
  dirty = true
}
const views = ['normal', 'vessels', 'four', 'short', 'valves', 'electric']
const btnLabels = {
  guide: 'help',
  full: 'fullscreen',
  pick: 'anatomy',
  flow: 'flow',
  names: 'names',
  reset: 'reset',
  pan: 'pan',
  out: 'zoomOut',
  in: 'zoomIn',
  prev: 'prev',
  next: 'next',
  restore: 'back',
  dismiss: 'close',
}
const canv = $('heart'),
  stage = $('stage'),
  sheet = $('sheet'),
  tags = $('tags'),
  leaders = $('leaders')
const svgNS = 'http://www.w3.org/2000/svg'
let labelButtons = new Map()
for (const e of q('[data-i]')) e.insertAdjacentHTML('afterbegin', icon(e.dataset.i))
$('caret').innerHTML = icon('down')
function switchView(v) {
  mode = v
  previous = null
  camera.focus = false
  resetCamera()
  id = {
    normal: 'ao',
    vessels: layer === 'veins' ? 'svc' : layer === 'coronary' ? 'lad' : 'pt',
    four: 'lv',
    short: 'lv',
    valves: 'av',
    electric: 'sa',
  }[mode]
  update()
}
for (const v of views) {
  const b = node('button')
  b.dataset.view = v
  b.onclick = () => switchView(v)
  $('views').append(b)
}
for (const b of q('[data-layer]'))
  b.onclick = () => {
    layer = b.dataset.layer
    switchView('vessels')
  }
const legend = [
  ['rich', '#FF8880'],
  ['poor', '#79B8FF'],
  ['sig', '#FFD172'],
]
function translate() {
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr'
  document.title = tr('title')
  for (const b of q('[data-lang]')) pressed(b, b.dataset.lang === lang)
  for (const e of q('[data-t]')) e.textContent = tr(e.dataset.t)
  for (const [id, key] of Object.entries(btnLabels)) attr($(id), key)
  for (const [id, key] of [
    ['views', 'views'],
    ['heart', 'canvas'],
    ['orient', 'patient'],
    ['seek', 'drag'],
    ['scrub2', 'time'],
    ['search', 'find'],
  ])
    attr($(id), key)
  $('fallback').querySelector('img').alt = tr('static')
  $('loading').textContent = tr('loading')
  for (const b of q('#views button')) b.textContent = tr(b.dataset.view)
  for (const b of q('#waves button')) {
    b.title = `${tr('shortcut')}: ${b.textContent}`
    b.setAttribute('aria-label', b.title)
  }
  $('legend').replaceChildren(
    ...legend.map(([k, c]) => {
      const s = node('span'),
        i = node('i')
      i.style.setProperty('--tone', c)
      s.append(i, tr(k))
      return s
    }),
  )
  $('swap').textContent = lang === 'fa' ? 'EN' : 'فارسی'
  labelButtons.clear()
  tags.replaceChildren()
  if (page) content()
  update()
}
for (const b of q('[data-lang]'))
  b.onclick = () => {
    lang = b.dataset.lang
    try {
      localStorage.heartbeatLanguage = lang
    } catch {}
    translate()
  }
$('swap').onclick = () =>
  document.querySelector('[data-lang="' + (lang === 'fa' ? 'en' : 'fa') + '"]').click()
function moveTime(v) {
  playing = false
  t = clamp(Math.round(v), 0, 800)
  update()
}
function jump(delta) {
  const i = clamp(physiology(t).phase + delta, 0, steps.length - 1)
  moveTime(steps[i][1])
}
$('prev').onclick = () => jump(-1)
$('next').onclick = () => jump(1)
function toggle() {
  if (t >= 800) t = 0
  playing = !playing
  update()
}
for (const k of ['play', 'chartPlay']) $(k).onclick = toggle
for (const k of ['seek', 'scrub2']) $(k).oninput = (e) => moveTime(+e.target.value)
q('#waves button').forEach((b, i) => (b.onclick = () => moveTime([43, 163, 395][i])))
for (const [k, f] of Object.entries({
  flow: () => (flow = !flow),
  names: () => (names = !names),
  pan: () => (pan = !pan),
  in: () => zoom(1.21),
  out: () => zoom(1 / 1.21),
  reset: () => {
    if (previous && camera.zoom === 1 && !camera.dx && !camera.dy && !camera.yaw && !camera.pitch)
      $('restore').click()
    else resetCamera()
  },
}))
  $(k).onclick = () => {
    f()
    update()
  }
function zoom(r, x = stage.clientWidth / 2, y = stage.clientHeight / 2) {
  const z = clamp(camera.zoom * r, 0.55, 4.5),
    ratio = z / camera.zoom
  camera.dx = ratio * camera.dx + (1 - ratio) * (x - stage.clientWidth / 2)
  camera.dy = ratio * camera.dy + (1 - ratio) * (y - stage.clientHeight / 2)
  camera.zoom = z
  update()
}
function focus(k) {
  if (!anatomy[k]) return
  if (!previous) previous = { mode, id, layer, camera: { ...camera } }
  id = k
  resetCamera()
  camera.focus = anatomy[k].evidence !== 'off'
  if (anatomy[k].evidence === 'plane') mode = 'valves'
  else if (['sa', 'avn', 'his', 'rbb', 'lbb', 'purk'].includes(k)) mode = 'electric'
  else if (arteries.includes(k) || veins.includes(k)) {
    mode = 'vessels'
    layer = veins.includes(k) ? 'veins' : 'arteries'
  } else if (k === 'lad' || k === 'rca') {
    mode = 'vessels'
    layer = 'coronary'
  } else if (camera.focus) mode = 'four'
  $('announce').textContent = title(k)
  update()
}
$('restore').onclick = () => {
  if (previous) {
    mode = previous.mode
    id = previous.id
    layer = previous.layer
    Object.assign(camera, previous.camera)
    previous = null
    update()
  }
}
$('refocus').onclick = () => focus(id)
for (const [k, v] of Object.entries({
  pick: 'search',
  dictionary: 'search',
  phaseBtn: 'phase',
  phaseList: 'phase',
  charts: 'chart',
  guide: 'guide',
  route: 'route',
}))
  $(k).onclick = () => show(v)
$('dismiss').onclick = () => sheet.close()
sheet.addEventListener('close', () => {
  page = null
  update()
})
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {}
}
document.addEventListener('fullscreenchange', () => {
  attr($('full'), document.fullscreenElement ? 'exitFull' : 'fullscreen')
  update()
})
if (!document.fullscreenEnabled) $('full').hidden = true
function show(p) {
  page = p
  content()
  if (!sheet.open) sheet.showModal()
  if (p === 'search') $('search').focus()
  update()
}
function aLink(url, label) {
  const a = node('a', label)
  a.href = url
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  return a
}
function content() {
  const headings = {
    search: 'all',
    phase: 'phases',
    chart: 'charts',
    guide: 'help',
    route: 'route',
  }
  $('heading').textContent = tr(headings[page])
  sheet.classList.toggle('wide', page === 'chart')
  for (const p of Object.keys(headings)) $(p + 'Page').hidden = p !== page
  if (page === 'search') results()
  if (page === 'phase') {
    $('info').textContent = tr('sample')
    $('six').replaceChildren(
      ...steps.map((s, i) => {
        const b = node('button', phase(i)[0]),
          n = node('small', `${fmt(s[0])} ${tr('ms')} · ${phase(i)[1]}`)
        b.append(n)
        b.onclick = () => {
          moveTime(s[1])
          sheet.close()
        }
        return b
      }),
    )
  }
  if (page === 'guide') {
    const refs = [
      ['https://zenodo.org/records/4590294', 'credit'],
      ['https://creativecommons.org/licenses/by/4.0/', 'dataLicense'],
      ['https://www.nhlbi.nih.gov/health/heart/blood-flow', 'refFlow'],
      ['https://fipat.library.dal.ca/wp-content/uploads/2021/08/FIPAT-TA2-Part-4.pdf', 'anatomy'],
    ]
    $('guidePage').replaceChildren(
      ...['guide1', 'vesselGuide', 'guide2', 'guide3', 'guide4', 'guide5'].map((x) =>
        node('p', tr(x)),
      ),
      node('h3', tr('source')),
      ...refs.map(([url, k]) => {
        const p = node('p')
        p.append(aLink(url, tr(k)))
        return p
      }),
      node('p', 'Heartbeat · Pac-Man'),
    )
  }
  if (page === 'route') {
    const item = routeKey,
      a = anatomy[item]
    const text = node('p', a.description[lang])
    const names = node('p', `${tr('step')} ${fmt(routeCount)} · ${title(item)}`)
    const restart = node('button', tr('start')),
      showOnHeart = node('button', tr('focus'))
    restart.onclick = () => {
      routeKey = 'body'
      routeCount = 1
      content()
    }
    showOnHeart.onclick = () => {
      focus(item)
      sheet.close()
    }
    const branches = a.next.map((k) => {
      const b = node('button', title(k))
      b.onclick = () => {
        routeKey = k
        routeCount++
        content()
      }
      return b
    })
    $('routePage').replaceChildren(
      node('p', tr('pathNote')),
      names,
      text,
      node('h3', tr('links')),
      ...branches,
      restart,
      ...(a.evidence === 'off' ? [] : [showOnHeart]),
    )
  }
  if (page === 'chart') {
    $('plots').replaceChildren(
      ...['ecg', 'pressure', 'ap'].flatMap((k, i) => {
        const r = node('div')
        r.className = 'row'
        r.append(node('strong', tr(k)), node('small', tr(i === 1 ? 'mmHg' : 'mV')))
        const c = node('canvas')
        c.id = 'chart' + i
        c.setAttribute('role', 'img')
        c.setAttribute('aria-label', tr(k))
        return [r, c]
      }),
    )
  }
}
function results() {
  const query = $('search').value.trim().toLocaleLowerCase()
  const entries = Object.entries(anatomy).filter(([k, a]) =>
    [k, a.en, a.fa, a.la, ...(a.aliases ?? [])].join(' ').toLocaleLowerCase().includes(query),
  )
  $('results').replaceChildren(
    ...(entries.length
      ? entries.map(([k, a]) => {
          const b = node('button')
          b.type = 'button'
          b.dataset.structure = k
          b.append(
            node('strong', a[lang]),
            node(
              'small',
              [
                a[lang === 'fa' ? 'en' : 'fa'],
                a.la,
                tr(veins.includes(k) || k === 'ao' || k === 'pt' ? 'mixed' : a.evidence),
              ]
                .filter(Boolean)
                .join(' · '),
            ),
          )
          b.onclick = () => {
            focus(k)
            $('search').value = ''
            sheet.close()
          }
          return b
        })
      : [node('p', tr('empty'))]),
  )
}
$('search').oninput = results
function draw(c, kind) {
  const w = c.clientWidth,
    h = c.clientHeight
  if (!w || !h) return
  const d = Math.min(devicePixelRatio, 2)
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
    c.width = Math.round(w * d)
    c.height = Math.round(h * d)
  }
  const x = c.getContext('2d')
  x.setTransform(d, 0, 0, d, 0, 0)
  x.clearRect(0, 0, w, h)
  x.fillStyle = '#0b1824'
  x.fillRect(0, 0, w, h)
  x.strokeStyle = '#29404f'
  x.lineWidth = 1
  x.beginPath()
  for (let i = 1; i < 8; i++) {
    x.moveTo((w * i) / 8, 0)
    x.lineTo((w * i) / 8, h)
  }
  for (let i = 1; i < 5; i++) {
    x.moveTo(0, (h * i) / 5)
    x.lineTo(w, (h * i) / 5)
  }
  x.stroke()
  const lines =
    kind === 'pressure'
      ? [
          ['ao', 0, 135, '#79b8ff'],
          ['lv', 0, 135, '#ff8880'],
        ]
      : kind === 'ap'
        ? [['ap', -105, 42, '#ffd172']]
        : [['ecg', -0.4, 1.23, '#a4d9d8']]
  for (const [key, lo, hi, color] of lines) {
    x.beginPath()
    x.strokeStyle = color
    x.lineWidth = 1.65
    for (let i = 0; i <= 200; i++) {
      const y = h - ((signals(i * 4)[key] - lo) / (hi - lo)) * h
      i ? x.lineTo((i * w) / 200, y) : x.moveTo(0, y)
    }
    x.stroke()
  }
  x.strokeStyle = '#78e1c5'
  x.lineWidth = 2
  x.beginPath()
  x.moveTo((t * w) / 800, 0)
  x.lineTo((t * w) / 800, h)
  x.stroke()
  if (kind === 'ecg' && w > 100) {
    x.fillStyle = '#b7c8d2'
    x.font = '10px sans-serif'
    for (const [s, tc] of [
      ['S1', 180],
      ['S2', 460],
    ])
      x.fillText(s, (tc * w) / 800 + 3, h - 5)
  }
  if (kind === 'pressure') {
    x.font = '11px sans-serif'
    x.fillStyle = '#ff8880'
    x.fillText(title('lv'), 6, 13)
    x.fillStyle = '#79b8ff'
    x.textAlign = 'right'
    x.fillText(title('ao'), w - 6, 13)
    x.textAlign = 'left'
  }
}
let lastInfo = ''
function hud(s) {
  const inf = [lang, s.phase, mode, id, camera.focus, !!previous, s.av, s.sl].join('|')
  const playKey = playing ? 'pause' : 'play'
  attr(
    $('reset'),
    previous && camera.zoom === 1 && !camera.dx && !camera.dy && !camera.yaw && !camera.pitch
      ? 'back'
      : 'reset',
  )
  $('zoomVal').textContent = Math.round(camera.zoom * 100) + '%'
  $('layers').hidden = mode !== 'vessels' || !model
  for (const b of q('[data-layer]')) pressed(b, b.dataset.layer === layer)
  for (const k of ['play', 'chartPlay']) {
    const b = $(k)
    if (b.dataset.state !== playKey) {
      b.innerHTML = icon(playKey)
      b.dataset.state = playKey
    }
    attr(b, playKey)
  }
  for (const [k, v] of Object.entries({ flow, names, pan })) pressed($(k), v)
  $('flow').hidden =
    mode === 'electric' ||
    mode === 'short' ||
    (mode === 'vessels' && layer === 'coronary') ||
    !model
  for (const b of q('#views button')) pressed(b, b.dataset.view === mode)
  $('time').textContent = $('t2').textContent = clock()
  for (const k of ['seek', 'scrub2']) {
    $(k).value = t
    $(k).setAttribute('aria-valuetext', clock())
  }
  if (inf !== lastInfo) {
    lastInfo = inf
    const a = anatomy[id]
    $('phase').textContent = phase(s.phase)[0]
    $('name').textContent = title(id)
    $('desc').textContent = a.description[lang]
    $('narrative').textContent = phase(s.phase)[1]
    $('evidence').textContent = tr(a.evidence)
    $('restore').hidden = !previous
    $('refocus').hidden = a.evidence === 'off' || !model
    if (veins.includes(id) || id === 'ao' || id === 'pt') $('evidence').textContent = tr('mixed')
    $('status').replaceChildren(
      ...[
        ['group1', s.av],
        ['group2', s.sl],
      ].map(([k, v]) => {
        const row = node('div'),
          d = node('dd', tr(v ? 'open' : 'closed'))
        d.classList.toggle('active', !!v)
        row.append(node('dt', tr(k)), d)
        return row
      }),
    )
  }
  draw($('ecg'), 'ecg')
  if (page === 'chart')
    for (const [i, k] of ['ecg', 'pressure', 'ap'].entries()) draw($('chart' + i), k)
}
function labels() {
  if (!model || !names) {
    for (const b of labelButtons.values()) b.hidden = true
    leaders.replaceChildren()
    return
  }
  const w = stage.clientWidth,
    h = stage.clientHeight
  leaders.setAttribute('viewBox', `0 0 ${w} ${h}`)
  const choices =
    mode === 'normal'
      ? ['ao', 'pt', 'svc', 'ivc', 'lad', 'lpa', 'rv', 'lv']
      : mode === 'vessels'
        ? layer === 'veins'
          ? veins
          : layer === 'coronary'
            ? ['rca', 'lad']
            : arteries
        : mode === 'valves'
          ? ['av', 'mv', 'tv', 'pv']
          : mode === 'electric'
            ? ['sa', 'avn', 'his', 'rbb', 'lbb', 'purk']
            : mode === 'short'
              ? ['lv', 'rv']
              : ['lv', 'rv', 'la', 'ra', 'mv', 'tv']
  for (const b of labelButtons.values()) b.hidden = true
  leaders.replaceChildren()
  const placed = []
  const list =
    camera.focus || w < 570 || camera.zoom > 1.8 || document.body.classList.contains('large')
      ? [id]
      : [...new Set([id, ...choices])]
  const items = list
    .map((key) => ({ key, point: model.project(key, !camera.focus) }))
    .filter(({ key, point }) => key === id || (point && !point.hidden))
  items.sort((a, b) => (a.point?.y || 0) - (b.point?.y || 0))
  for (const { key, point } of items) {
    let b = labelButtons.get(key)
    if (!b) {
      b = node('button', title(key))
      b.type = 'button'
      b.dataset.label = key
      b.dir = 'auto'
      b.onclick = () => focus(key)
      labelButtons.set(key, b)
      tags.append(b)
    }
    b.hidden = false
    pressed(b, id === key)
    const bw = b.offsetWidth,
      bh = b.offsetHeight,
      compact = list.length === 1
    const left = (point?.x ?? 0) < w / 2
    const x = left ? 10 : w - bw - 10
    const hide = !point || point.hidden
    const base = compact ? (point?.y > h * 0.49 ? h - 12 - bh / 2 : 35 + bh / 2) : (point?.y ?? 42)
    let y = clamp(base, 33 + bh / 2, h - 6 - bh / 2)
    const ok = (c) =>
      c >= 33 + bh / 2 &&
      c <= h - 6 - bh / 2 &&
      !placed.some((b) => b.left === left && Math.abs(b.y - c) < (b.h + bh) / 2 + 6) &&
      !items.some(
        ({ point: p }) => p && p.x >= x - 8 && p.x <= x + bw + 8 && Math.abs(p.y - c) < bh / 2 + 6,
      )
    if (!ok(y)) {
      const test = [1, -1, 2, -2, 3, -3].map((i) => y + i * (bh + 7)).find(ok)
      if (test == null && key !== id) {
        b.hidden = true
        continue
      }
      y = test ?? y
    }
    if (h < bh + 41 || w < bw + 16) {
      b.hidden = true
      continue
    }
    b.style.left = `${x}px`
    b.style.top = `${y}px`
    placed.push({ left, y, h: bh })
    b.title = hide ? tr('pin') + ' ' + tr('focus') : title(key)
    if (hide) continue
    const make = (tag, attrs) => {
      const a = document.createElementNS(svgNS, tag)
      for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v)
      leaders.append(a)
    }
    const color = key === id ? '#78e1c5' : '#d0e0ec',
      start = left ? x + bw : x,
      end = point.x
    make('path', {
      d: `M${start} ${y} H${0.55 * start + 0.45 * end} L${end} ${point.y}`,
      stroke: color,
      fill: 'none',
      'stroke-width': 1.2,
    })
    make('circle', {
      cx: point.x,
      cy: point.y,
      r: 3.5,
      fill: color,
      stroke: '#0b141e',
      'stroke-width': 1.2,
    })
  }
}
function init() {
  try {
    model = createHeart(canv)
    canv.hidden = false
    $('fallback').hidden = true
    lastInfo = ''
  } catch (e) {
    fallback()
    console.info('3D unavailable:', e.message)
  } finally {
    $('loading').hidden = true
    update()
  }
}
function fallback() {
  model = null
  canv.hidden = true
  $('fallback').hidden = false
  $('loading').hidden = true
  lastInfo = ''
  update()
}
canv.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  fallback()
})
canv.addEventListener('webglcontextrestored', init)
let pointers = new Map(),
  moved = false
function dist() {
  const [a, b] = [...pointers.values()]
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
}
canv.onpointerdown = (e) => {
  if (e.button !== 0) return
  canv.setPointerCapture(e.pointerId)
  if (!pointers.size) moved = false
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size > 1) moved = true
}
canv.onpointermove = (e) => {
  const p = pointers.get(e.pointerId)
  if (!p) return
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y
  const before = dist()
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (before > 5) {
    const [a, b] = pointers.values(),
      r = canv.getBoundingClientRect()
    zoom(dist() / before, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top)
  } else if (moved || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 1) {
    moved = true
    drag(dx, dy, pan || e.shiftKey)
  }
}
function drag(dx, dy, shift) {
  if (shift) {
    camera.dx += dx
    camera.dy += dy
  } else {
    camera.yaw -= dx * 0.009
    camera.pitch = clamp(camera.pitch - dy * 0.009, -1.4, 1.4)
  }
  update()
}
canv.onpointerup = (e) => {
  pointers.delete(e.pointerId)
  if (moved || !model) return
  const b = canv.getBoundingClientRect(),
    hit = model.pick(e.clientX - b.left, e.clientY - b.top)
  if (hit) focus(hit)
}
canv.onpointercancel = (e) => pointers.delete(e.pointerId)
canv.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || e.metaKey || !e.deltaY) return
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? stage.clientHeight : 1)
    const r = canv.getBoundingClientRect()
    e.preventDefault()
    zoom(Math.exp(-clamp(dy, -250, 250) * 0.0019), e.clientX - r.left, e.clientY - r.top)
  },
  { passive: false },
)
document.addEventListener('keydown', (e) => {
  if (
    e.code === 'Space' &&
    !e.repeat &&
    !sheet.open &&
    !e.target.closest('button,input,select,canvas,a')
  ) {
    e.preventDefault()
    toggle()
  }
})
canv.onkeydown = (e) => {
  const motion = {
    ArrowLeft: [-18, 0],
    ArrowRight: [18, 0],
    ArrowUp: [0, -18],
    ArrowDown: [0, 18],
  }[e.key]
  if (motion) {
    e.preventDefault()
    drag(...motion, e.shiftKey || pan)
  }
  if (e.key === 'Home') {
    e.preventDefault()
    resetCamera()
    update()
  }
  if (e.key === ' ') {
    e.preventDefault()
    toggle()
  }
  if (['+', '=', '-'].includes(e.key)) {
    e.preventDefault()
    zoom(e.key === '-' ? 1 / 1.21 : 1.21)
  }
}
function resize() {
  document.body.classList.toggle(
    'large',
    parseFloat(getComputedStyle(document.documentElement).fontSize) > 21,
  )
  update()
}
new ResizeObserver(resize).observe(stage)
new ResizeObserver(resize).observe($('phase'))
document.fonts.ready.then(resize)
function frame(now) {
  if (playing && last) t = (t + Math.min(now - last, 100) * +$('speed').value) % 800
  last = now
  if (dirty || (playing && now - lastRender > 12)) {
    const s = physiology(t)
    lastRender = now
    $('layers').hidden = mode !== 'vessels' || !model
    if (model) {
      Object.assign(model.state, { ...camera, mode, id, layer })
      model.render({ ...s, t, flow })
      const normal = model.orientation()
      if (normal) {
        $('r').textContent = tr(normal[0] >= 0 ? 'right' : 'left')
        $('l').textContent = tr(normal[0] >= 0 ? 'left' : 'right')
        $('orient').hidden = false
      }
    } else $('orient').hidden = true
    if (dirty || now - lastLabel > 120) {
      labels()
      lastLabel = now
    }
    hud(s)
    dirty = false
  }
  requestAnimationFrame(frame)
}
translate()
if (reduced.matches) $('speed').value = '.1'
init()
requestAnimationFrame(frame)
