import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
export async function inspect(file = '../dist/index.html', width = 1400, height = 900) {
  let browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  let p = await browser.newPage({ viewport: { width, height }, offline: true })
  p.on('pageerror', (e) => console.log(e.message, e.stack))
  p.on('console', (m) => {
    if (m.type() !== 'warning') console.log(m.text().slice(0, 800))
  })
  await p.goto(new URL(file, import.meta.url).href)
  await p.evaluate(() => document.fonts.ready)
  return { p, browser }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const { p, browser } = await inspect()
  try {
    await p.waitForFunction(() => document.getElementById('loading').hidden)
    await p.locator('#heart').waitFor({ state: 'visible' })
    await p.screenshot({ path: 'test-results/preview.png', fullPage: true })
    console.log('Saved test-results/preview.png')
  } finally {
    await browser.close()
  }
}
