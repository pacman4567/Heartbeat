import { MeshoptSimplifier as simplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { readFileSync as file, writeFileSync as save } from 'node:fs'
await simplifier.ready
const folder = process.argv[2]
const read = (name, type) => new type(Uint8Array.from(file(folder + '/' + name)).buffer)
const v = read('vertices', Float32Array),
  lock = read('lock', Uint8Array)
for (let i = 1; i <= 6; i++) {
  const f = read('faces' + i, Uint32Array)
  const [out, error] = simplifier.simplifyWithAttributes(
    f,
    v,
    3,
    new Float32Array(0),
    0,
    [],
    lock,
    3 * Math.floor((f.length / 3) * (i <= 4 ? 0.215 : 0.74)),
    0.0045,
    ['LockBorder'],
  )
  console.log('Label', i, 'triangles', f.length / 3, 'to', out.length / 3, 'scaled error', error)
  save(folder + '/reduced' + i, out)
}
