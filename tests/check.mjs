import { inspect } from './view.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { steps, physiology, signals } from '../src/calculate.js'
import anatomy from '../translations/anatomy.json' with { type: 'json' }
const html = await readFile('outputs/Heartbeat.html', 'utf8')
assert.equal(html, await readFile('dist/index.html', 'utf8'))
assert(
  html.includes('Permission is hereby granted') && html.includes('The Vazirmatn Project Authors'),
)
for (const item of Object.values(anatomy)) {
  for (const locale of ['fa', 'en']) assert(item[locale] && item.description[locale])
  for (const next of item.next) assert(anatomy[next])
}
for (let t = 0; t <= 800; t++) {
  const s = physiology(t)
  assert(!(s.av && s.sl))
  for (const v of Object.values(signals(t))) assert(Number.isFinite(v))
  for (const v of [s.avAngle, s.slAngle, s.empty, s.atrial]) assert(v >= 0 && v <= 1)
}
steps.forEach(([start, example], i) => {
  assert.equal(physiology(start).phase, i)
  assert.equal(physiology(example).phase, i)
})
const { p, browser } = await inspect('../outputs/Heartbeat.html', 390, 844)
try {
  await p.waitForFunction(() => document.querySelector('#name').textContent === 'آئورت')
  assert.equal(await p.title(), 'ضربان قلب')
  assert.equal(await p.locator('meta[name=author]').getAttribute('content'), 'Pac-Man')
  assert(await p.locator('#heart').isVisible())
  assert.equal(
    await p.evaluate(
      () => performance.getEntriesByType('resource').filter((e) => /^https?:/.test(e.name)).length,
    ),
    0,
  )
  for (const [key, layer] of [
    ['rca', 'coronary'],
    ['ivc', 'veins'],
    ['rpa', 'arteries'],
  ]) {
    await p.click('#pick')
    await p.click('[data-structure=' + key + ']')
    await p.waitForFunction(
      (n) => document.querySelector('#name').textContent === n,
      anatomy[key].fa,
    )
    assert.equal(await p.locator('[data-layer=' + layer + ']').getAttribute('aria-pressed'), 'true')
    await p.click('#reset')
    await p.waitForFunction(
      () => document.querySelector('[data-view=normal]').getAttribute('aria-pressed') === 'true',
    )
  }
  console.log(
    'Offline HTML, credits, three focus and return paths, glossary links and 801 time samples passed.',
  )
} finally {
  await browser.close()
}
