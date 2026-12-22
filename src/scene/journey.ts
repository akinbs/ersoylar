export const JOURNEY = {
  loadStart: 0.12,
  loadEnd: 0.34,
  descentStart: 0.40,
  descentEnd: 0.94,
} as const

export type JourneyPhase = 'balcony' | 'loading' | 'descent' | 'arrival'

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const segment = (p: number, a: number, b: number) => clamp((p - a) / (b - a))
const smooth = (t: number) => t * t * (3 - 2 * t)

/** True when both samples look the same, so nothing has to be drawn again. */
export function isSamePose(a: JourneyPose, b: JourneyPose) {
  return a.transfer === b.transfer && a.descent === b.descent && a.cameraFollow === b.cameraFollow && a.introOpacity === b.introOpacity
}

export type JourneyPose = ReturnType<typeof sampleJourney>

/** Pure sampling makes backward scrolling and direct jumps repeatable. */
export function sampleJourney(progress: number) {
  const p = clamp(progress)
  const transfer = smooth(segment(p, JOURNEY.loadStart, JOURNEY.loadEnd))
  const descent = smooth(segment(p, JOURNEY.descentStart, JOURNEY.descentEnd))
  const phase: JourneyPhase = p < JOURNEY.loadStart ? 'balcony'
    : p < JOURNEY.descentStart ? 'loading'
      : p < JOURNEY.descentEnd ? 'descent' : 'arrival'
  return {
    progress: p,
    transfer,
    descent,
    platformProgress: 1 - descent,
    phase,
    cameraFollow: smooth(segment(p, 0.32, 0.58)),
    introOpacity: 1 - smooth(segment(p, 0.08, 0.25)),
  }
}
