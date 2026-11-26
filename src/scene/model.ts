import * as THREE from 'three'
import { OPEN_ANGLE, OPEN_EXTENSION, PLATFORM_CARRIAGE_OFFSET, PLATFORM_DECK_TOP, RAIL_LENGTH } from './rig'
import { JOURNEY, sampleJourney } from './journey'

export const PART_NAMES = ['building', 'balcony', 'truck', 'outriggers', 'boomPivot', 'railBase', 'railMiddle', 'railTip', 'platform', 'boxes'] as const
export type PartName = typeof PART_NAMES[number]
export type SceneParts = Record<PartName, THREE.Group>

export interface LiftState {
  /** Radians from vertical toward the building. */
  boomAngle: number
  /** Independent slide of each nested segment, in scene units. */
  middleExtension: number
  tipExtension: number
  /** 0 = lower stop, 1 = top of currently extended rails. */
  platformProgress: number
}

export const INITIAL_STATE: LiftState = {
  boomAngle: OPEN_ANGLE,
  middleExtension: OPEN_EXTENSION,
  tipExtension: OPEN_EXTENSION,
  platformProgress: 1,
}

export function createSceneModel(asset: THREE.Object3D, onChange?: () => void) {
  const source = asset.getObjectByName('ersoylarScene')
  if (!source) throw new Error('Blender model is missing ersoylarScene')
  const root = source.clone(true) as THREE.Group
  const parts = Object.fromEntries(PART_NAMES.map((name) => {
    const part = root.getObjectByName(name)
    if (!part) throw new Error(`Blender model is missing ${name}`)
    return [name, part]
  })) as SceneParts
  const { boxes, boomPivot, railMiddle, railTip, platform } = parts
  const carriage = root.getObjectByName('carriage') as THREE.Group
  if (!carriage) throw new Error('Blender model is missing carriage')
  const boxRestPosition = boxes.position.clone()
  const journey = { progress: 0 }
  const hydraulicBarrel = root.getObjectByName('hydraulicBarrel')
  const hydraulicRod = root.getObjectByName('hydraulicRod')
  const hydraulicBase = new THREE.Vector3(4.9, 1.27, 1.1)
  const hydraulicTop = new THREE.Vector3()
  const hydraulicDirection = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true
      object.receiveShadow = true
    }
  })
  const state = { ...INITIAL_STATE }
  const attachment = new THREE.Vector3()
  const lowerStop = 0.55
  const clamp = THREE.MathUtils.clamp
  root.updateMatrixWorld(true)
  const boxBottomOffset = new THREE.Box3().setFromObject(boxes).min.y - boxRestPosition.y
  const loadedBoxOffset = new THREE.Vector3(0, PLATFORM_DECK_TOP - boxBottomOffset, 0)
  const boxTransferTarget = new THREE.Vector3()

  function update(next: Partial<LiftState> = {}) {
    Object.assign(state, next)
    state.boomAngle = clamp(state.boomAngle, 0, Math.PI / 2)
    // At least 0.75 units of overlap remain between adjacent segments.
    state.middleExtension = clamp(state.middleExtension, 0, RAIL_LENGTH - 0.75)
    state.tipExtension = clamp(state.tipExtension, 0, RAIL_LENGTH - 0.75)
    state.platformProgress = clamp(state.platformProgress, 0, 1)
    boomPivot.rotation.z = state.boomAngle
    railMiddle.position.y = state.middleExtension
    railTip.position.y = state.tipExtension
    const total = RAIL_LENGTH + state.middleExtension + state.tipExtension
    carriage.position.y = THREE.MathUtils.lerp(lowerStop, total, state.platformProgress)
    root.updateMatrixWorld(true)
    carriage.getWorldPosition(attachment)
    // Platform is a sibling of boomPivot: no boom rotation is inherited.
    platform.position.copy(root.worldToLocal(attachment))
    platform.position.x += PLATFORM_CARRIAGE_OFFSET
    platform.rotation.set(0, 0, 0)
    if (hydraulicBarrel && hydraulicRod) {
      hydraulicTop.set(0, 1.25, 0)
      boomPivot.localToWorld(hydraulicTop)
      root.worldToLocal(hydraulicTop)
      const distance = hydraulicTop.distanceTo(hydraulicBase)
      hydraulicDirection.subVectors(hydraulicTop, hydraulicBase).normalize()
      hydraulicBarrel.position.copy(hydraulicBase)
      hydraulicBarrel.quaternion.setFromUnitVectors(up, hydraulicDirection)
      hydraulicRod.position.copy(hydraulicBase).addScaledVector(hydraulicDirection, 1.22)
      hydraulicRod.quaternion.copy(hydraulicBarrel.quaternion)
      hydraulicRod.scale.y = Math.max(0.03, distance - 1.22)
    }
    root.updateMatrixWorld(true)
    onChange?.()
  }

  function loadBoxes() {
    // Preserve the boxes' world transform; subsequent transfer can be animated locally.
    root.updateMatrixWorld(true)
    platform.attach(boxes)
    onChange?.()
  }

  function reset() {
    root.add(boxes)
    boxes.position.copy(boxRestPosition)
    boxes.rotation.set(0, 0, 0)
    update(INITIAL_STATE)
    journey.progress = 0
  }

  function setJourneyProgress(progress: number) {
    const pose = sampleJourney(progress)
    journey.progress = pose.progress
    update({ ...INITIAL_STATE, platformProgress: pose.platformProgress })
    if (pose.progress >= JOURNEY.loadEnd) {
      if (boxes.parent !== platform) platform.attach(boxes)
      boxes.position.copy(loadedBoxOffset)
    } else {
      if (boxes.parent !== root) root.attach(boxes)
      boxTransferTarget.copy(platform.position).add(loadedBoxOffset)
      boxes.position.lerpVectors(boxRestPosition, boxTransferTarget, pose.transfer)
      // Clear the balcony tile and the small metal transfer lip.
      boxes.position.y += Math.sin(pose.transfer * Math.PI) * 0.025
    }
    boxes.rotation.set(0, 0, 0)
    root.updateMatrixWorld(true)
    onChange?.()
  }

  update()
  return { root, parts, carriage, state, journey, update, loadBoxes, reset, setJourneyProgress }
}

export type SceneModel = ReturnType<typeof createSceneModel>
