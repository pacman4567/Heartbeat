import { exportMesh, evalPipe } from 'forma-3d'
import { writeFileSync as save } from 'node:fs'
const code = 'annulus = torus(1,0.036,segs=64)'
const test = await evalPipe(code, { strict: true })
if (!test.ok || !test.parts.annulus.watertight) throw Error('Invalid guide')
const obj = new TextDecoder().decode(await exportMesh(code, 'obj', { strict: true }))
let p = [],
  f = []
for (const line of obj.split('\n')) {
  const [k, ...a] = line.split(/ +/)
  if (k === 'v') p.push(...a.map(Number))
  if (k === 'f') for (let j = 2; j < a.length; j++) f.push(a[0] - 1, a[j - 1] - 1, a[j] - 1)
}
save('models/annulus.forma', code)
save('models/guide.json', JSON.stringify({ p, f }))
console.log(test.text)
