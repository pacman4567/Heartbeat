import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { writeReport } from './report.mjs'
const url = pathToFileURL(resolve('dist/index.html')).href
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const context = await browser.newContext({ offline: true })
  const p = await context.newPage(),
    errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto(url)
  await p.locator('#heart').waitFor({ state: 'visible' })
  await p.locator('[data-lang=en]').click()
  const waitText = (id, text) =>
    p.waitForFunction(([id, text]) => document.getElementById(id).textContent === text, [id, text])
  const waitValue = (id, value) =>
    p.waitForFunction(([id, value]) => document.getElementById(id).value === value, [id, value])
  await waitText('name', 'Aorta')
  const box = await p.locator('#heart').boundingBox()
  await p.mouse.move(box.x + box.width * 0.43, box.y + box.height * 0.47)
  await p.mouse.wheel(0, -120)
  await waitText('zoomVal', '126%')
  await p.mouse.wheel(0, 120)
  await waitText('zoomVal', '100%')
  await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
  for (const lang of ['fa', 'en']) {
    await p.setViewportSize({ width: 1280, height: 840 })
    await p.locator('[data-lang=' + lang + ']').click()
    await waitText('name', lang === 'fa' ? 'آئورت' : 'Aorta')
    const violations = await p.evaluate(async () => {
      const r = await axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      return r.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])
    })
    assert.deepEqual(violations, [])
  }
  await p.locator('#heart').focus()
  await p.keyboard.press('=')
  await waitText('zoomVal', '121%')
  await p.keyboard.press('Home')
  await waitText('zoomVal', '100%')

  const cases = []
  for (const locale of ['fa', 'en']) {
    await p.locator('[data-lang=' + locale + ']').click()
    for (const [width, height] of [
      [390, 844],
      [568, 320],
      [540, 360],
      [541, 360],
      [569, 360],
      [570, 360],
      [970, 768],
      [971, 768],
      [320, 568],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width, height })
      await p.locator('#reset').click()
      await p.locator('#in').click({ clickCount: 2 })
      await waitText('zoomVal', '146%')
      await p.locator('#tags button:not([hidden])').first().waitFor({ state: 'visible' })
      const r = await p.evaluate(() => {
        const buttons = [...document.querySelectorAll('#tags button:not([hidden])')].map((x) =>
            x.getBoundingClientRect(),
          ),
          b = document.querySelector('#play').getBoundingClientRect()
        return {
          labels: buttons.length,
          overlaps: buttons.some((a, i) =>
            buttons
              .slice(i + 1)
              .some(
                (b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top,
              ),
          ),
          play: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth,
          overflow: document.documentElement.scrollWidth > innerWidth,
        }
      })
      assert(
        r.labels > 0 && !r.overlaps && r.play && !r.overflow,
        JSON.stringify([width, height, r]),
      )
      cases.push({ locale, width, height, ...r })
    }
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.locator('#pick').click()
  await p.locator('#search').fill('aortic valve')
  await p.locator('[data-structure=av]').click()
  await waitText('name', 'Aortic valve')
  await p.locator('#seek').fill('330')
  await p.locator('[data-lang=fa]').click()
  assert.equal(await p.locator('#seek').inputValue(), '330')
  await waitText('name', 'دریچهٔ آئورت')
  assert.equal(await p.locator('html').getAttribute('dir'), 'rtl')
  assert.equal(await p.locator('#seek').getAttribute('dir'), 'ltr')
  await p.locator('#charts').click()
  await p.locator('#scrub2').fill('205')
  await waitValue('seek', '205')
  await p.keyboard.press('Escape')
  for (const view of ['normal', 'vessels', 'four', 'short', 'valves', 'electric']) {
    await p.locator(`[data-view=${view}]`).click()
    await p.waitForFunction(
      (v) => document.querySelector(`[data-view=${v}]`).getAttribute('aria-pressed') === 'true',
      view,
    )
  }
  await p.locator('[data-view=vessels]').click()
  for (const key of ['veins', 'coronary', 'arteries']) {
    await p.locator('[data-layer=' + key + ']').click()
    await p.waitForFunction(
      (k) =>
        document.querySelector('[data-layer=' + k + ']').getAttribute('aria-pressed') === 'true',
      key,
    )
  }
  await p.locator('#guide').click()
  await p.locator('#swap').click()
  assert.equal(await p.locator('html').getAttribute('lang'), 'en')
  await p.keyboard.press('Escape')
  await p.locator('#play').click()
  await p.waitForFunction(() => +document.getElementById('seek').value !== 205)
  await p.locator('#play').click()
  await p.locator('#names').click()
  await p.waitForFunction(() => !document.querySelector('#tags button:not([hidden])'))
  await p.locator('#names').click()
  await p.locator('#route').click()
  await p.locator('#routePage button').first().click()
  await p.keyboard.press('Escape')
  assert.deepEqual(errors, [])
  await writeReport('test-matrix.json', cases)
  console.log(
    'Offline, locale/state, charts, six views, vascular layers, route, playback, keyboard, wheel, viewport and zoom checks passed.',
  )
  const ctx = await browser.newContext({ offline: true })
  await ctx.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (k, ...a) {
      return k === 'webgl2' || k === 'webgl' ? null : get.call(this, k, ...a)
    }
  })
  const f = await ctx.newPage()
  await f.goto(url)
  await f.locator('#fallback').waitFor({ state: 'visible' })
  assert(await f.locator('#fallback img').evaluate((e) => e.complete && e.naturalWidth > 0))
  console.log('Static fallback loaded offline.')
} finally {
  await browser.close()
}
