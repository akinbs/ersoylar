import assert from 'node:assert/strict'
import * as THREE from 'three'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { createSceneModel, PART_NAMES } from '../src/scene/model'
import { BALCONY_RIGHT, BALCONY_TOP, PLATFORM_CARRIAGE_OFFSET, PLATFORM_DECK_TOP, PLATFORM_HALF_WIDTH, RAIL_LENGTH, PIVOT_POSITION } from '../src/scene/rig'
import { JOURNEY } from '../src/scene/journey'

// Node has no image decoder: check the shipped geometry and rig without the palette texture.
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const shipped = await io.readBinary(await readFile(new URL('../public/models/ersoylar-scene.glb', import.meta.url)))
for (const texture of shipped.getRoot().listTextures()) texture.dispose()
for (const extension of shipped.getRoot().listExtensionsUsed()) if (extension.extensionName === 'EXT_meshopt_compression') extension.dispose()
const bytes = await io.writeBinary(shipped)
const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
const asset = await new GLTFLoader().parseAsync(buffer, '')
const model = createSceneModel(asset.scene)
const { root, parts, carriage } = model
const near = (actual: number, expected: number, label: string) => assert.ok(Math.abs(actual - expected) < 1e-6, `${label}: ${actual} != ${expected}`)

// These checks protect the mechanical relationships, rather than mesh counts.
for (const name of PART_NAMES) assert.equal(root.getObjectByName(name), parts[name], `Accessible part: ${name}`)
assert.equal(parts.railMiddle.parent, parts.railBase)
assert.equal(parts.railTip.parent, parts.railMiddle)
assert.equal(parts.railBase.parent, parts.boomPivot)
assert.equal(parts.balcony.parent, parts.building)
assert.equal(parts.boxes.parent, root, 'Boxes initially stay on the balcony')
near(parts.platform.position.y + PLATFORM_DECK_TOP, BALCONY_TOP, 'Decks align vertically')
assert.ok(Math.abs(parts.platform.position.x - PLATFORM_HALF_WIDTH - BALCONY_RIGHT) < 0.015, 'Loading edge meets balcony')
parts.boomPivot.position.toArray().forEach((value, i) => near(value, PIVOT_POSITION[i], 'Pivot is at truck hinge'))

const truckPosition = parts.truck.position.clone()
const buildingPosition = parts.building.position.clone()
const boxesPosition = parts.boxes.getWorldPosition(new THREE.Vector3()).clone()
for (const state of [
  { platformProgress: 0 },
  { platformProgress: 0.5, boomAngle: 0.7 },
  { platformProgress: 1, middleExtension: 1.7, tipExtension: 2.2, boomAngle: 0.4 },
  { platformProgress: 0, middleExtension: 0, tipExtension: 0, boomAngle: Math.PI / 2 },
]) {
  model.update(state)
  const a = carriage.getWorldPosition(new THREE.Vector3())
  a.x += PLATFORM_CARRIAGE_OFFSET
  const b = parts.platform.getWorldPosition(new THREE.Vector3())
  near(a.distanceTo(b), 0, 'Carriage and offset platform stay connected by yoke')
  near(parts.platform.getWorldQuaternion(new THREE.Quaternion()).angleTo(new THREE.Quaternion()), 0, 'Platform stays horizontal')
  const rod = root.getObjectByName('hydraulicRod')
  assert.ok(rod, 'Blender hydraulic rod exists')
  const rodEnd = rod.localToWorld(new THREE.Vector3(0, 1, 0))
  const boomAnchor = parts.boomPivot.localToWorld(new THREE.Vector3(0, 1.25, 0))
  near(rodEnd.distanceTo(boomAnchor), 0, 'Hydraulic ram stays attached to boom')
  assert.ok(parts.railMiddle.position.y < RAIL_LENGTH, 'Middle rail overlaps base')
  assert.ok(parts.railTip.position.y < RAIL_LENGTH, 'Tip rail overlaps middle')
  assert.ok(parts.truck.position.equals(truckPosition), 'Truck stays fixed')
  assert.ok(parts.building.position.equals(buildingPosition), 'Building stays fixed')
  assert.ok(parts.boxes.getWorldPosition(new THREE.Vector3()).equals(boxesPosition), 'Unloaded boxes stay fixed')
}

let feet = 0
parts.outriggers.traverse((part) => {
  if (part.name.startsWith('outriggerFoot')) {
    const bounds = new THREE.Box3().setFromObject(part)
    near(bounds.min.y, 0, 'Outrigger foot touches ground')
    feet++
  }
})
assert.equal(feet, 4)

model.reset()
const beforeAttach = parts.boxes.getWorldPosition(new THREE.Vector3()).clone()
model.loadBoxes()
near(parts.boxes.getWorldPosition(new THREE.Vector3()).distanceTo(beforeAttach), 0, 'Attaching boxes preserves world transform')
const beforeTravel = parts.boxes.getWorldPosition(new THREE.Vector3()).clone()
model.update({ platformProgress: 0.8 })
assert.ok(parts.boxes.getWorldPosition(new THREE.Vector3()).distanceTo(beforeTravel) > 0.1, 'Attached boxes travel with platform')
model.reset()
near(parts.boxes.getWorldPosition(new THREE.Vector3()).distanceTo(boxesPosition), 0, 'Reset returns boxes to balcony')
console.log('PASS: 10 named parts, nested rails, deck alignment, hinge origin, level platform, fixed objects, 4 grounded feet, box attachment and reset.')

// Random-access poses must agree with playing the scroll forwards or backwards.
const poses = new Map<number, number[]>()
const points = [0, 0.12, 0.2, JOURNEY.loadEnd, 0.4, 0.55, 0.8, 0.94, 1]
for (const p of points) {
  model.setJourneyProgress(p)
  const worldBox = parts.boxes.getWorldPosition(new THREE.Vector3())
  poses.set(p, [...worldBox.toArray(), ...parts.platform.position.toArray()])
  assert.ok(parts.truck.position.equals(truckPosition), 'Truck stays fixed in journey')
  if (p >= JOURNEY.loadEnd) {
    assert.equal(parts.boxes.parent, parts.platform, 'Load follows platform after transfer')
    const loadBounds = new THREE.Box3().setFromObject(parts.boxes)
    near(loadBounds.min.y, parts.platform.position.y + PLATFORM_DECK_TOP, 'Load rests on platform floor')
    assert.ok(loadBounds.min.x >= parts.platform.position.x - PLATFORM_HALF_WIDTH, 'Load fits left deck edge')
    assert.ok(loadBounds.max.x <= parts.platform.position.x + PLATFORM_HALF_WIDTH, 'Load fits right deck edge')
    const carriageWorld = carriage.getWorldPosition(new THREE.Vector3())
    const railXAtDeck = carriageWorld.x - PLATFORM_DECK_TOP * Math.tan(model.state.boomAngle)
    assert.ok(railXAtDeck + 0.13 < parts.platform.position.x - PLATFORM_HALF_WIDTH, 'Rail clears loading deck during descent')
  }
}
for (const p of [...points].reverse()) {
  model.setJourneyProgress(p)
  const actual = [...parts.boxes.getWorldPosition(new THREE.Vector3()).toArray(), ...parts.platform.position.toArray()]
  actual.forEach((v, i) => near(v, poses.get(p)![i], 'Reverse scroll reproduces same pose'))
}
model.setJourneyProgress(0.9)
model.setJourneyProgress(0.18)
model.setJourneyProgress(0.9)
const jumpBox = parts.boxes.getWorldPosition(new THREE.Vector3()).clone()
model.reset()
model.setJourneyProgress(0.9)
near(jumpBox.distanceTo(parts.boxes.getWorldPosition(new THREE.Vector3())), 0, 'Direct jump agrees with replay')
model.reset()
console.log('PASS: reversible transfer/descent, correct box parenting, load fits deck, grounded load, random access and fixed truck.')
