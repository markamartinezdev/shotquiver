import { describe, it, expect } from 'vitest'
import { targetReview, targetHotspots } from './target-review'
import { createSession } from './scoring'
import { indoor300, rounds, withTargetFace } from './rounds'

describe('Target review', () => {
  it('combines all ends without inventing coordinates or mutating scores', () => {
    const s = createSession(indoor300)
    s.ends[0].arrows[0] = { score: 'X', position: { x: 0, y: 0 } }
    s.ends[1].arrows[0] = { score: '5', position: { x: 0.1, y: 0 } }
    s.ends[2].arrows[0] = { score: '4' }
    const before = structuredClone(s)
    expect(targetReview(s, -1)[0]).toMatchObject({
      count: 3,
      plotted: 2,
      total: 14,
    })
    expect(targetReview(s, 1)[0]).toMatchObject({
      count: 1,
      plotted: 1,
      total: 5,
      ends: [2],
    })
    expect(s).toEqual(before)
  })
  it('preserves separate spots and separates Field setups', () => {
    const s = createSession(withTargetFace(indoor300, 'five-spot'))
    const center = withTargetFace(indoor300, 'five-spot').targetFace!.centers[0]
    s.ends[1].arrows[0] = { score: 'X', position: { ...center } }
    expect(targetReview(s, -1)[0].arrows[5]?.position).toEqual(center)
    const field = Object.values(rounds).find((r) => r.family === 'field')!
    const groups = targetReview(createSession(field), -1)
    expect(groups.length).toBeGreaterThan(1)
    expect(groups.reduce((n, g) => n + g.ends.length, 0)).toBe(field.ends)
  })
  it('shows no heat for missing coordinates and stronger density for clustered arrows', () => {
    expect(targetHotspots([])).toEqual([])
    const points = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0.02, y: 0 },
      { x: 0.8, y: 0.8 },
    ]
    const cells = targetHotspots(points)
    const nearCenter = cells.filter((c) => Math.hypot(c.x, c.y) < 0.1)
    const nearOutlier = cells.filter(
      (c) => Math.hypot(c.x - 0.8, c.y - 0.8) < 0.1
    )
    expect(Math.max(...nearCenter.map((c) => c.intensity))).toBe(1)
    expect(Math.max(...nearOutlier.map((c) => c.intensity))).toBeLessThan(0.5)
    expect(
      cells.every(
        (c) =>
          Number.isFinite(c.intensity) && c.intensity > 0 && c.intensity <= 1
      )
    ).toBe(true)
  })
})
