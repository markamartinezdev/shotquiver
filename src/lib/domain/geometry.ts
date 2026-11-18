import type { Position, Score, TargetRing } from './types'

export function radialScore(
  rings: readonly TargetRing[],
  diameter: number,
  p: Position,
  shaft: number
): Score {
  const edge = Math.hypot(p.x, p.y) - shaft / (diameter * 10)
  return rings.find((r) => edge <= r.radius + 1e-9)?.score ?? 'M'
}
