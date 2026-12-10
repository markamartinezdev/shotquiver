import { endRound } from './rounds'
import { endStats } from './scoring'
import type { Arrow, Position, RoundDefinition, Session } from './types'

export function targetReview(session: Session, selectedEnd: number) {
  const groups = new Map<
    string,
    {
      round: RoundDefinition
      arrows: (Arrow | null)[]
      ends: number[]
      count: number
      total: number
    }
  >()
  session.ends.forEach((end, i) => {
    if (selectedEnd !== -1 && selectedEnd !== i) return
    const round = endRound(session, i)
    const key = JSON.stringify([
      round.targetFace,
      round.targetDiameterCm,
      round.distance,
    ])
    const group = groups.get(key) ?? {
      round,
      arrows: [],
      ends: [],
      count: 0,
      total: 0,
    }
    const stats = endStats(end, round)
    group.arrows.push(...end.arrows)
    group.ends.push(i + 1)
    group.count += stats.count
    group.total += stats.total
    groups.set(key, group)
  })
  return [...groups.values()].map((g) => ({
    ...g,
    plotted: g.arrows.filter((a) => a?.position).length,
  }))
}

// Gaussian neighborhood density in normalized board coordinates. Spots retain
// their own positions. Intensity is relative to the peak on this target.
export function targetHotspots(points: Position[]) {
  if (!points.length) return []
  const cells: { x: number; y: number; density: number }[] = []
  const bandwidth = 0.08
  let peak = 0
  for (let row = 0; row < 50; row++)
    for (let col = 0; col < 50; col++) {
      const x = -1.225 + col * 0.05,
        y = -1.225 + row * 0.05
      let density = 0
      for (const point of points) {
        const d = (x - point.x) ** 2 + (y - point.y) ** 2
        if (d <= (bandwidth * 3) ** 2)
          density += Math.exp(-d / (2 * bandwidth ** 2))
      }
      peak = Math.max(peak, density)
      cells.push({ x, y, density })
    }
  return cells
    .filter((c) => c.density > peak * 0.04)
    .map((c) => ({ ...c, intensity: c.density / peak }))
}
