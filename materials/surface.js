import * as T from 'three'
export function surface(color, cut = false) {
  const mat = new T.MeshPhongMaterial({
    color,
    specular: cut ? 0x110b09 : 0x2d2424,
    shininess: cut ? 12 : 19,
    side: T.DoubleSide,
  })
  if (cut) {
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -1
    mat.polygonOffsetUnits = -1
  }
  return mat
}
