import { describe, expect, it } from 'vitest'
import { rounds, sessionRound, withTargetFace } from './rounds'
import { usaaRounds } from './usaa'
import { createSession, endStats, sessionStats, withArrow } from './scoring'
import { makeBackup, parseBackup } from '../data/backup'
import type { Position, RoundDefinition, Score } from './types'

const recurve = rounds['usaa-indoor-600-recurve']
const compound = rounds['usaa-indoor-600-compound']
function plotted(round: RoundDefinition, p: Position, shaft = 0) {
  return { position: p, score: round.scorePosition(p, shaft) }
}

describe('USA Archery rounds', () => {
  it.each(usaaRounds)(
    'completes $name with the correct maximum and tie counts',
    (round) => {
      const s = createSession(round)
      const outdoor = round.family === 'usaa-outdoor'
      s.ends.forEach((end) => {
        end.arrows = end.arrows.map(() => ({ score: outdoor ? 'X' : '10' }))
        end.committed = true
      })
      const max = round.id.includes('1200') ? 1200 : outdoor ? 720 : 600
      expect(sessionStats(s)).toMatchObject({
        total: max,
        max,
        tens: max / 10,
        xs: outdoor ? 72 : 0,
        nines: 0,
        average: 10,
        complete: true,
      })
      expect(s.ends.length).toBe(outdoor ? 12 : max / 30)
      expect(s.ends[0].arrows.length).toBe(outdoor ? 6 : 3)
      expect(parseBackup(JSON.stringify(makeBackup([s])))).toEqual([s])
    }
  )

  it('uses a 4 cm recurve 10 and a 2 cm compound 10 with no indoor X', () => {
    expect(recurve.scorePosition({ x: 0.075, y: 0 }, 0)).toBe('10')
    expect(compound.scorePosition({ x: 0.075, y: 0 }, 0)).toBe('9')
    expect(compound.scorePosition({ x: 0.05, y: 0 }, 0)).toBe('10')
    expect(compound.scorePosition({ x: 0.05001, y: 0 }, 0)).toBe('9')
    expect(compound.scorePosition({ x: 0.065, y: 0 }, 6)).toBe('10')
    expect(compound.scorePosition({ x: 0.06501, y: 0 }, 6)).toBe('9')
    expect(recurve.scorePosition({ x: 0.115, y: 0 }, 6)).toBe('10')
    expect(recurve.scorePosition({ x: 0.11501, y: 0 }, 6)).toBe('9')
    expect(recurve.scores).not.toContain('X')
    expect(compound.scores).not.toContain('X')
  })

  it('scores every full-face zone, the outer edge, and misses', () => {
    for (let i = 1; i <= 10; i++) {
      expect(recurve.scorePosition({ x: i / 10, y: 0 }, 0)).toBe(String(11 - i))
      expect(recurve.scorePosition({ x: i / 10 + 0.0001, y: 0 }, 0)).toBe(
        i === 10 ? 'M' : String(10 - i)
      )
    }
    expect(recurve.scorePosition({ x: 1.015, y: 0 }, 6)).toBe('1')
    expect(recurve.scorePosition({ x: 1.0151, y: 0 }, 6)).toBe('M')
  })

  it.each(['triangle-three-spot', 'vertical-three-spot'] as const)(
    'scales %s spots and shaft contact correctly',
    (id) => {
      for (const base of [recurve, compound]) {
        const round = withTargetFace(base, id)
        const face = round.targetFace!
        expect(face.boardDiameterCm * face.radius).toBeCloseTo(20)
        expect(round.scores).toEqual(['10', '9', '8', '7', '6', 'M'])
        const [a, b] = face.centers
        expect(
          (Math.hypot(a.x - b.x, a.y - b.y) * face.boardDiameterCm) / 2
        ).toBeCloseTo(22)
        for (const center of face.centers) {
          expect(round.scorePosition(center, 0)).toBe('10')
          const edge = (base.innerTen ? 2 : 4) / face.boardDiameterCm
          const contact = 6 / (face.boardDiameterCm * 10)
          expect(
            round.scorePosition(
              { x: center.x + edge + contact, y: center.y },
              6
            )
          ).toBe('10')
          expect(
            round.scorePosition(
              { x: center.x + edge + contact + 0.0001, y: center.y },
              6
            )
          ).toBe('9')
        }
        expect(
          round.scorePosition({ x: a.x, y: a.y - face.radius - 0.0001 }, 0)
        ).toBe('M')
        expect(
          withTargetFace(round, 'single').scorePosition({ x: 0.95, y: 0 }, 0)
        ).toBe('1')
      }
    }
  )

  it('keeps only the lowest arrow per triple spot and restores scores after editing', () => {
    const round = withTargetFace(recurve, 'triangle-three-spot')
    const [a, b, c] = round.targetFace!.centers
    let s = createSession(round)
    s.shaftDiameterMm = 0
    s = withArrow(s, 0, 0, plotted(round, a))
    s = withArrow(s, 0, 1, plotted(round, { x: a.x + 0.24, y: a.y })) // 8
    s = withArrow(s, 0, 2, plotted(round, b))
    const before = structuredClone(s)
    expect(endStats(s.ends[0], round)).toMatchObject({
      total: 18,
      count: 3,
      tens: 1,
      penalties: 1,
      arrows: [{ score: 'M' }, { score: '8' }, { score: '10' }],
    })
    expect(s).toEqual(before)
    expect(sessionStats(s)).toMatchObject({ total: 18, average: 6 })
    const imported = parseBackup(JSON.stringify(makeBackup([s])))[0]
    expect(sessionStats(imported).total).toBe(18)
    expect(imported.ends[0].arrows[0]?.score).toBe('10')
    s = withArrow(s, 0, 1, plotted(round, c))
    expect(sessionStats(s)).toMatchObject({ total: 30, tens: 3 })
    expect(sessionStats(before).total).toBe(18) // Undo snapshot retains the penalty.
    expect(sessionRound(s).targetFace?.id).toBe('triangle-three-spot')
  })

  it('handles three equal arrows on one spot, gaps, and final button scores', () => {
    const round = withTargetFace(compound, 'vertical-three-spot')
    const arrow = plotted(round, { x: 0, y: 0 })
    expect(
      endStats({ arrows: [arrow, arrow, arrow], committed: true }, round)
    ).toMatchObject({ total: 10, tens: 1, penalties: 2 })
    expect(
      endStats(
        {
          arrows: [
            arrow,
            { score: 'M', position: { x: 1.1, y: 1.1 } },
            { score: '9' },
          ],
          committed: true,
        },
        round
      )
    ).toMatchObject({ total: 19, tens: 1, nines: 1, penalties: 0 })
    expect(
      endStats(
        {
          arrows: [{ score: '10' }, { score: '10' }, { score: '9' }],
          committed: true,
        },
        round
      )
    ).toMatchObject({ total: 29, tens: 2, nines: 1, penalties: 0 })
  })

  it('uses senior outdoor distances and preserves the full-size X and 10 rings on cropped faces', () => {
    for (const [bow, distance, diameter] of [
      ['recurve', 70, 122],
      ['barebow', 50, 122],
      ['compound', 50, 80],
    ] as const) {
      const round = rounds[`usaa-outdoor-720-${bow}`]
      expect(round.distance).toBe(`${distance} meters`)
      expect(round.targetDiameterCm).toBe(diameter)
      const face = round.targetFace!
      const x = (diameter * 0.05) / face.boardDiameterCm
      const ten = (diameter * 0.1) / face.boardDiameterCm
      expect(round.scorePosition({ x, y: 0 }, 0)).toBe('X')
      expect(round.scorePosition({ x: x + 0.0001, y: 0 }, 0)).toBe('10')
      expect(round.scorePosition({ x: ten, y: 0 }, 0)).toBe('10')
      expect(round.scorePosition({ x: ten + 0.0001, y: 0 }, 0)).toBe('9')
      expect(round.scorePosition({ x: 1, y: 0 }, 0)).toBe(
        bow === 'compound' ? '5' : '1'
      )
      expect(round.scorePosition({ x: 1.0001, y: 0 }, 0)).toBe('M')
      expect(
        round.scorePosition({ x: 1 + 6 / (face.boardDiameterCm * 10), y: 0 }, 6)
      ).toBe(bow === 'compound' ? '5' : '1')
    }
    const round = rounds['usaa-outdoor-720-compound']
    expect(round.targetFace?.boardDiameterCm).toBe(48)
    expect(round.scores).toEqual(['X', '10', '9', '8', '7', '6', '5', 'M'])
    expect(
      endStats(
        {
          arrows: [
            { score: 'X' },
            { score: '10' },
            { score: '9' },
            { score: 'M' },
          ],
          committed: false,
        },
        round
      )
    ).toMatchObject({ total: 29, tens: 2, xs: 1, count: 4 })
  })

  it('rejects incompatible faces and unsupported scores in backups', () => {
    for (const [round, score] of [
      [recurve, 'X'],
      [withTargetFace(compound, 'triangle-three-spot'), '5'],
      [rounds['usaa-outdoor-720-compound'], '4'],
    ] as [RoundDefinition, Score][]) {
      const s = withArrow(createSession(round), 0, 0, { score })
      expect(() => parseBackup(JSON.stringify(makeBackup([s])))).toThrow(
        /invalid/i
      )
    }
    expect(() => withTargetFace(recurve, 'five-spot')).toThrow()
    expect(() =>
      withTargetFace(rounds['usaa-outdoor-720-compound'], 'triangle-three-spot')
    ).toThrow()
  })
})
