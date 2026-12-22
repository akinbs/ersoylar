/**
 * Turns the detailed Blender export into the model that ships to visitors.
 *   assets/blender/ersoylar-scene.source.glb -> public/models/ersoylar-scene.glb
 *
 * - One mesh per moving part: the texture-free materials become a tiny palette texture.
 * - Detail smaller than a screen pixel is simplified away.
 * - Named groups (the rig used by src/scene/model.ts) stay untouched.
 */
import { stat, readFile, writeFile } from 'node:fs/promises'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, joinPrimitives, palette, prune, quantize, reorder, transformMesh, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const SOURCE = 'assets/blender/ersoylar-scene.source.glb'
const OUTPUT = 'public/models/ersoylar-scene.glb'
const MANIFEST = 'public/models/scene-manifest.json'
/** Largest allowed surface deviation in scene units (the balcony is 10.2 units high). */
const MAX_ERROR = 0.004
const ERROR_BY_MATERIAL = { 'Tread edges': 0.012, 'Tire rubber': 0.006 }
const NORMAL_WEIGHT = 0.05
/** Blender's cube with a three-segment bevel. Most of the scene is built from these. */
const BEVELLED_BOX_TRIANGLES = 188
/** Pieces too small for their bevel to be visible. */
const SHARP_BOX_MATERIALS = ['Tread edges']
/** Groups that never move relative to their parent, so their meshes can join it. */
const RIGID_GROUPS = ['box1', 'box2', 'box3', 'platformYoke']

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const document = await io.read(SOURCE)
const root = document.getRoot()

const countTriangles = () => root.listNodes().reduce((sum, node) => sum
  + (node.getMesh()?.listPrimitives() ?? []).reduce((s, p) => s + p.getIndices().getCount() / 3, 0), 0)
const before = countTriangles()

for (const material of root.listMaterials()) {
  // Stay double-sided: several cab panels are modelled facing inwards.
  material.setDoubleSided(true)
  // Clearcoat needs a much heavier shader for a barely visible highlight.
  material.setExtension('KHR_materials_clearcoat', null)
}

// Bake mesh offsets so every mesh lives directly in its part's coordinate system.
for (const node of root.listNodes()) {
  const mesh = node.getMesh()
  if (!mesh) continue
  if (node.listChildren().length) throw new Error(`Mesh node with children: ${node.getName()}`)
  if (mesh.listParents().filter((parent) => parent.propertyType === 'Node').length > 1) throw new Error(`Shared mesh: ${mesh.getName()}`)
  // Feet keep their own origin: scripts/check-scene.ts verifies ground contact.
  if (node.getName().startsWith('outriggerFoot')) continue
  transformMesh(mesh, node.getMatrix())
  node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1])
}
for (const name of RIGID_GROUPS) {
  const group = root.listNodes().find((node) => node.getName() === name)
  if (!group) throw new Error(`Missing group ${name}`)
  const parent = group.getParentNode()
  for (const child of group.listChildren()) {
    transformMesh(child.getMesh(), group.getMatrix())
    parent.addChild(child)
  }
  group.dispose()
}

for (const mesh of root.listMeshes()) for (const primitive of mesh.listPrimitives()) {
  primitive.setAttribute('TEXCOORD_0', null)
  // Rounding removes float noise so that equal corners really share one vertex.
  const normal = primitive.getAttribute('NORMAL')
  normal.setArray(normal.getArray().map((value) => Math.round(value * 127) / 127))
}
await document.transform(weld())

const stats = { boxes: 0 }
for (const mesh of root.listMeshes()) for (const primitive of mesh.listPrimitives()) {
  const material = primitive.getMaterial().getName()
  const out = { positions: [], normals: [], indices: [] }
  const rest = []
  for (const triangles of components(primitive)) {
    const box = triangles.length === BEVELLED_BOX_TRIANGLES && fitBox(primitive, triangles)
    if (box) { appendBox(out, box, !SHARP_BOX_MATERIALS.includes(material)); stats.boxes++ } else rest.push(...triangles.flat())
  }
  if (rest.length) {
    const positions = primitive.getAttribute('POSITION').getArray()
    const normals = primitive.getAttribute('NORMAL').getArray()
    const [simplified] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(rest), positions, 3, normals, 3, [NORMAL_WEIGHT, NORMAL_WEIGHT, NORMAL_WEIGHT], null, 0,
      ERROR_BY_MATERIAL[material] ?? MAX_ERROR, ['ErrorAbsolute', 'Permissive'])
    const remap = new Map()
    for (const index of simplified.length ? simplified : rest) {
      if (!remap.has(index)) {
        remap.set(index, out.positions.length / 3)
        out.positions.push(...positions.subarray(index * 3, index * 3 + 3))
        out.normals.push(...normals.subarray(index * 3, index * 3 + 3))
      }
      out.indices.push(remap.get(index))
    }
  }
  const buffer = root.listBuffers()[0]
  primitive.setAttribute('POSITION', document.createAccessor().setType('VEC3').setArray(new Float32Array(out.positions)).setBuffer(buffer))
  primitive.setAttribute('NORMAL', document.createAccessor().setType('VEC3').setArray(new Float32Array(out.normals)).setBuffer(buffer))
  primitive.setIndices(document.createAccessor().setType('SCALAR').setArray(new Uint32Array(out.indices)).setBuffer(buffer))
}

await document.transform(palette({ min: 2 }))
if (root.listMaterials().filter((m) => m.listParents().some((p) => p.propertyType === 'Primitive')).length !== 1) throw new Error('Expected one shared material')

// One draw call per part.
for (const part of root.listNodes()) {
  const meshNodes = part.listChildren().filter((node) => node.getMesh() && !node.getName().startsWith('outriggerFoot'))
  if (meshNodes.length < 2) continue
  const joined = joinPrimitives(meshNodes.flatMap((node) => node.getMesh().listPrimitives()))
  for (const node of meshNodes) node.dispose()
  part.addChild(document.createNode(`${part.getName()}__mesh`).setMesh(document.createMesh(`${part.getName()}__mesh`).addPrimitive(joined)))
}
await document.transform(
  dedup(), prune({ keepLeaves: true, keepAttributes: false }),
  // Positions stay float so ground contact and deck heights remain exact.
  quantize({ pattern: /^(NORMAL|TEXCOORD_0)$/, quantizeNormal: 8, quantizeTexcoord: 12 }),
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
)
document.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
document.getRoot().listExtensionsUsed().find((e) => e.extensionName === 'KHR_materials_clearcoat')?.dispose()
await io.write(OUTPUT, document)

const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'))
Object.assign(manifest, { glb_bytes: (await stat(OUTPUT)).size, mesh_objects: root.listMeshes().length, triangles: countTriangles() })
await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`Optimised: ${before} -> ${manifest.triangles} triangles (${stats.boxes} boxes rebuilt), ${manifest.mesh_objects} meshes, ${(manifest.glb_bytes / 1024).toFixed(0)} KB`)

/** Splits a primitive into connected pieces, each a list of [a, b, c] triangles. */
function components(primitive) {
  const positions = primitive.getAttribute('POSITION').getArray()
  const indices = primitive.getIndices().getArray()
  const byPosition = new Map()
  const point = Array.from({ length: positions.length / 3 }, (_, i) => {
    const key = [0, 1, 2].map((k) => Math.round(positions[i * 3 + k] * 1e5)).join()
    if (!byPosition.has(key)) byPosition.set(key, i)
    return byPosition.get(key)
  })
  const parent = point.map((_, i) => i)
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  for (let i = 0; i < indices.length; i += 3) {
    parent[find(point[indices[i + 1]])] = find(point[indices[i]])
    parent[find(point[indices[i + 2]])] = find(point[indices[i]])
  }
  const pieces = new Map()
  for (let i = 0; i < indices.length; i += 3) {
    const id = find(point[indices[i]])
    if (!pieces.has(id)) pieces.set(id, [])
    pieces.get(id).push([indices[i], indices[i + 1], indices[i + 2]])
  }
  return [...pieces.values()]
}

/** Recovers axes, extents and bevel of a bevelled box, or null for any other shape. */
function fitBox(primitive, triangles) {
  const positions = primitive.getAttribute('POSITION').getArray()
  const at = (i) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]]
  const faces = triangles.map((triangle) => {
    const [a, b, c] = triangle.map(at)
    const n = cross(sub(b, a), sub(c, a))
    const area = Math.hypot(...n)
    return { triangle, area, normal: n.map((v) => v / (area || 1)) }
  }).sort((a, b) => b.area - a.area)
  const x = faces[0].normal
  const y = faces.find((face) => Math.abs(dot(face.normal, x)) < 1e-3)?.normal
  if (!y) return null
  const axes = [x, y, cross(x, y)]
  const points = [...new Set(triangles.flat())].map(at)
  const box = { axes, min: [], max: [], inset: [] }
  axes.forEach((axis, k) => {
    const values = points.map((p) => dot(p, axis))
    box.min[k] = Math.min(...values)
    box.max[k] = Math.max(...values)
  })
  // The flat faces show how far the bevel reaches along each axis.
  for (let k = 0; k < 3; k++) for (const sign of [-1, 1]) {
    const flat = faces.filter((face) => dot(face.normal, axes[k]) * sign > 0.9999)
    if (flat.length !== 2) return null
    const corners = flat.flatMap((face) => face.triangle.map(at))
    const limit = sign > 0 ? box.max[k] : -box.min[k]
    if (corners.some((p) => Math.abs(dot(p, axes[k]) * sign - limit) > 1e-3)) return null
    for (let j = 0; j < 3; j++) if (j !== k) {
      const inset = box.max[j] - Math.max(...corners.map((p) => dot(p, axes[j])))
      box.inset[j] = Math.max(box.inset[j] ?? 0, inset)
    }
  }
  return box
}

/** 24 vertices carrying exact face normals; a bevel strip only blends between them. */
function appendBox(out, { axes, min, max, inset }, bevel) {
  const base = out.positions.length / 3
  const vertex = (face, signs) => base + face * 4 + (signs[(face + 1) % 3] > 0 ? 1 : 0) + (signs[(face + 2) % 3] > 0 ? 2 : 0) + (signs[face] > 0 ? 12 : 0)
  for (const side of [-1, 1]) for (let face = 0; face < 3; face++) for (const v of [-1, 1]) for (const u of [-1, 1]) {
    const signs = []
    signs[face] = side; signs[(face + 1) % 3] = u; signs[(face + 2) % 3] = v
    const local = signs.map((sign, k) => (sign > 0 ? max[k] : min[k]) - (bevel && k !== face ? sign * inset[k] : 0))
    out.positions.push(...[0, 1, 2].map((c) => axes.reduce((sum, axis, k) => sum + axis[c] * local[k], 0)))
    out.normals.push(...axes[face].map((value) => value * side))
  }
  // Every polygon is oriented to face away from the centre of the box.
  const centre = [0, 1, 2].map((c) => axes.reduce((sum, axis, k) => sum + axis[c] * (min[k] + max[k]) / 2, 0))
  const at = (i) => out.positions.slice(i * 3, i * 3 + 3)
  const triangle = (a, b, c) => {
    const n = cross(sub(at(b), at(a)), sub(at(c), at(a)))
    out.indices.push(...(dot(n, sub(at(a), centre)) > 0 ? [a, b, c] : [a, c, b]))
  }
  const quad = (a, b, c, d) => { triangle(a, b, c); triangle(a, c, d) }
  for (let face = 0; face < 3; face++) for (const side of [-1, 1]) {
    const corner = (u, v) => { const s = []; s[face] = side; s[(face + 1) % 3] = u; s[(face + 2) % 3] = v; return vertex(face, s) }
    quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1))
  }
  if (!bevel) return
  for (let along = 0; along < 3; along++) for (const u of [-1, 1]) for (const v of [-1, 1]) {
    const a = (along + 1) % 3; const b = (along + 2) % 3
    const end = (face, w) => { const s = []; s[along] = w; s[a] = u; s[b] = v; return vertex(face, s) }
    quad(end(a, -1), end(a, 1), end(b, 1), end(b, -1))
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) triangle(...[0, 1, 2].map((face) => vertex(face, [x, y, z])))
}

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
