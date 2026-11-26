import { Vector3 } from 'three'

export const BALCONY_TOP = 10.2
export const BALCONY_RIGHT = -2.68
export const PIVOT_POSITION = [4.1, 1.85, 1.1] as const
export const RAIL_LENGTH = 4
export const PLATFORM_HALF_WIDTH = 0.925
export const PLATFORM_DECK_TOP = 0.37
export const PLATFORM_CARRIAGE_OFFSET = 0.95
export const OPEN_TARGET = new Vector3(-1.75, BALCONY_TOP - PLATFORM_DECK_TOP, 1.1)
const delta = OPEN_TARGET.clone().sub(new Vector3(PLATFORM_CARRIAGE_OFFSET, 0, 0)).sub(new Vector3(...PIVOT_POSITION))
export const OPEN_DISTANCE = delta.length()
export const OPEN_ANGLE = Math.atan2(-delta.x, delta.y)
export const OPEN_EXTENSION = (OPEN_DISTANCE - RAIL_LENGTH) / 2
