/** Rendering budget per device class. Phones are limited by filled pixels and shadow lookups. */
export const QUALITY = {
  phone: { maxPixelRatio: 1.5, shadowMapSize: 1024 },
  desktop: { maxPixelRatio: 1.75, shadowMapSize: 2048 },
} as const

export const getQuality = () =>
  window.matchMedia('(pointer: coarse), (max-width: 700px)').matches ? QUALITY.phone : QUALITY.desktop

const SAMPLE_FRAMES = 24
/** Very slow devices are judged on fewer frames, so that help arrives within a moment. */
const MIN_SAMPLE_FRAMES = 5
const MAX_SAMPLE_MS = 1200
/** Slower than ~45 fps counts as struggling. */
const SLOW_FRAME_MS = 22
/** Longer gaps mean that scrolling paused, not that rendering was slow. */
const IDLE_GAP_MS = 1000
const STEP = 0.25
const MIN_PIXEL_RATIO = 1

/**
 * Lowers the canvas resolution when frames arrive slowly while scrolling. If a step does
 * not help (for example iOS low power mode caps every page at 30 fps), it is undone.
 */
export function createResolutionGovernor(initialRatio: number) {
  let ratio = initialRatio
  let previousTypical: number | null = null
  let last = 0
  let samples: number[] = []
  let total = 0
  let settled = false
  /** Returns a new pixel ratio when it should change, otherwise null. */
  return (now: number): number | null => {
    const delta = now - last
    last = now
    if (settled || delta <= 0 || delta > IDLE_GAP_MS) return null
    total += delta
    samples.push(delta)
    if (samples.length < SAMPLE_FRAMES && (total < MAX_SAMPLE_MS || samples.length < MIN_SAMPLE_FRAMES)) return null
    // The median ignores the odd pause between two swipes.
    const typical = samples.sort((a, b) => a - b)[samples.length >> 1]
    samples = []
    total = 0
    if (previousTypical !== null && typical > previousTypical * 0.9) {
      settled = true
      ratio = Math.min(initialRatio, ratio + STEP)
      return ratio
    }
    if (typical <= SLOW_FRAME_MS || ratio <= MIN_PIXEL_RATIO) {
      previousTypical = null
      return null
    }
    previousTypical = typical
    ratio = Math.max(MIN_PIXEL_RATIO, ratio - STEP)
    return ratio
  }
}
