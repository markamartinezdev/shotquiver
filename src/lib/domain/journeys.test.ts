import { describe, expect, it } from 'vitest'
import {
  createJourney,
  journeyRound,
  journeySession,
  journeyStats,
  matchesJourney,
  validateJourney,
  assertJourneyLinks,
  linkSessionsToJourney,
} from './journeys'
import { customRound, indoor300, rounds, withTargetFace } from './rounds'
import { createSession } from './scoring'
import { makeBackup, parseArchive, parseBackup } from '../data/backup'
import type { Journey, Session } from './types'

function goal(): Journey {
  return {
    ...createJourney(indoor300),
    name: 'Indoor preparation',
    goalScore: 280,
  }
}
function complete(
  j: Journey,
  value: '1' | '2' | '3' | '4' | '5',
  date: string
): Session {
  const s = journeySession(j)
  s.createdAt = date
  s.ends.forEach((e) => {
    e.committed = true
    e.arrows = e.arrows.map(() => ({ score: value }))
  })
  return s
}

describe('Training journeys', () => {
  it('adds selected past sessions without changing scores, notes, or start dates', () => {
    const old = goal(),
      target = goal()
    const a = complete(old, '4', '2026-11-01T12:00:00Z')
    a.notes = 'Original training note'
    const b = createSession()
    const original = structuredClone([a, b])
    const added = linkSessionsToJourney([a, b], target, [a.id])
    expect(added[0]).toMatchObject({
      journeyId: target.id,
      createdAt: a.createdAt,
      notes: a.notes,
      ends: a.ends,
    })
    expect(added[1]).toBe(b)
    expect([a, b]).toEqual(original)
    expect(journeyStats(old, added).entries).toHaveLength(0)
    expect(journeyStats(target, added).best).toBe(240)
  })
  it('rejects unknown or incompatible selections and additions to archived journeys', () => {
    const j = goal(),
      a = createSession(),
      b = createSession(rounds['usaa-indoor-600-compound'])
    expect(() => linkSessionsToJourney([a, b], j, [a.id, b.id])).toThrow(
      'round and target face'
    )
    expect(() => linkSessionsToJourney([a], j, ['missing'])).toThrow()
    expect(() =>
      linkSessionsToJourney([a], { ...j, archived: true }, [a.id])
    ).toThrow('Restore')
    expect(a.journeyId).toBeUndefined()
  })
  it('supports multiple milestones without an overall goal and recalculates achievements after edits', () => {
    const j = validateJourney({
      ...goal(),
      goalScore: null,
      milestones: [
        {
          id: 'first',
          name: 'First 240',
          score: 240,
          targetDate: '2027-01-01',
        },
        { id: 'perfect', name: 'Perfect round', score: 300, targetDate: '' },
      ],
    })
    const a = complete(j, '4', '2026-12-01T12:00:00Z'),
      b = complete(j, '5', '2026-12-02T12:00:00Z')
    b.ends[0].committed = false
    expect(journeyStats(j, [b, a]).milestones).toMatchObject([
      { reachedAt: a.createdAt, hits: 1 },
      { reachedAt: null, hits: 0 },
    ])
    b.ends[0].committed = true
    expect(journeyStats(j, [b, a]).milestones).toMatchObject([
      { reachedAt: a.createdAt, hits: 2 },
      { reachedAt: b.createdAt, hits: 1 },
    ])
    b.ends[0].arrows[0] = { score: '4' }
    expect(journeyStats(j, [b, a]).milestones[1].reachedAt).toBeNull()
    expect(
      parseArchive(JSON.stringify(makeBackup([a, b], [j]))).journeys
    ).toEqual([j])
  })
  it('validates milestone scores, dates, duplicates, and limits', () => {
    const m = { id: 'one', name: 'Reach 280', score: 280, targetDate: '' }
    for (const patch of [
      { score: 301 },
      { score: 0 },
      { score: 1.5 },
      { name: '' },
      { targetDate: '2027-02-30' },
    ])
      expect(() =>
        validateJourney({ ...goal(), milestones: [{ ...m, ...patch }] })
      ).toThrow()
    expect(() => validateJourney({ ...goal(), milestones: [m, m] })).toThrow(
      'Duplicate'
    )
    expect(() =>
      validateJourney({
        ...goal(),
        milestones: Array.from({ length: 21 }, (_, i) => ({
          ...m,
          id: String(i),
        })),
      })
    ).toThrow('20 milestones')
    const old = goal()
    delete old.milestones
    expect(validateJourney(old).milestones).toEqual([])
  })
  it('starts practice with the exact saved format, face, and link', () => {
    const j = {
      ...createJourney(
        withTargetFace(
          rounds['usaa-indoor-600-compound'],
          'triangle-three-spot'
        )
      ),
      name: 'Competition',
    }
    const s = journeySession(j)
    expect(s.journeyId).toBe(j.id)
    expect(s.roundId).toBe(j.roundId)
    expect(s.targetFace).toBe('triangle-three-spot')
    expect(s.ends).toHaveLength(20)
    expect(matchesJourney(s, j)).toBe(true)
    expect(() => journeySession({ ...j, archived: true })).toThrow('Restore')
  })
  it('excludes incomplete and unrelated rounds from personal best, trend, and goal hits', () => {
    const j = goal()
    const finished = complete(j, '4', '2026-12-01T12:00:00Z')
    const partial = complete(j, '5', '2026-12-02T12:00:00Z')
    partial.ends[11].committed = false
    const unrelated = complete(goal(), '5', '2026-12-03T12:00:00Z')
    const stats = journeyStats(j, [partial, unrelated, finished])
    expect(stats).toMatchObject({
      best: 240,
      latest: 240,
      recent: 240,
      average: 240,
      count: 120,
      goalHits: 0,
      arrowAverage: 4.5,
      spread: null,
      change: null,
    })
    expect(stats.completed).toHaveLength(1)
    expect(stats.entries.map((e) => e.session.id)).toEqual([
      finished.id,
      partial.id,
    ])
    expect(stats.distribution['5']).toBe(60)
  })
  it('calculates recent-three change, population score spread, and goal hits in chronological order', () => {
    const j = { ...goal(), goalScore: 240 }
    const sessions = (['1', '2', '3', '3', '4', '5'] as const)
      .map((v, i) => complete(j, v, `2026-12-0${i + 1}T12:00:00Z`))
      .reverse()
    sessions[0].updatedAt = '2026-12-10T12:00:00Z'
    const stats = journeyStats(j, sessions)
    expect(stats).toMatchObject({
      best: 300,
      latest: 300,
      recent: 240,
      change: 120,
      average: 180,
      goalHits: 2,
      count: 360,
    })
    expect(stats.spread).toBeCloseTo(Math.sqrt(6000))
  })
  it('uses arrow-weighted averages and counts misses with partial sessions', () => {
    const j = goal(),
      a = journeySession(j),
      b = journeySession(j)
    a.ends[0].arrows[0] = { score: '5' }
    b.ends[0].arrows = [
      { score: '1' },
      { score: '1' },
      { score: 'M' },
      null,
      null,
    ]
    expect(journeyStats(j, [a, b])).toMatchObject({
      count: 4,
      arrowAverage: 1.75,
      missRate: 25,
      best: null,
      recent: null,
    })
  })
  it('rejects incompatible faces, rules, and custom configurations', () => {
    const j = goal(),
      s = journeySession(j)
    expect(matchesJourney({ ...s, targetFace: 'five-spot' }, j)).toBe(false)
    expect(matchesJourney(createSession(rounds['nfaa-field-28']), j)).toBe(
      false
    )
    const round = customRound({
      id: 'custom',
      name: 'Practice',
      ends: 2,
      arrowsPerEnd: 3,
      distance: 18,
      unit: 'meters',
      targetDiameterCm: 40,
      face: 'rings',
      maxScore: 10,
      useX: false,
    })
    const custom = { ...createJourney(round), name: 'Custom journey' }
    const session = journeySession(custom)
    expect(matchesJourney(session, custom)).toBe(true)
    expect(
      matchesJourney(
        {
          ...session,
          customConfig: { ...session.customConfig!, distance: 25 },
        },
        custom
      )
    ).toBe(false)
    expect(() =>
      assertJourneyLinks([{ ...s, targetFace: 'five-spot' }], [j])
    ).toThrow('different')
    expect(() => assertJourneyLinks([s], [])).toThrow('missing')
  })
  it('aligns triple spots for physical grouping and uses penalized scoring totals', () => {
    const j = {
      ...createJourney(
        withTargetFace(rounds['usaa-indoor-600-recurve'], 'triangle-three-spot')
      ),
      name: 'Three spots',
    }
    const r = journeyRound(j),
      s = journeySession(j)
    s.shaftDiameterMm = 0
    s.ends[0].arrows = r.targetFace!.centers.map((position) => ({
      position,
      score: r.scorePosition(position, 0),
    }))
    expect(journeyStats(j, [s])).toMatchObject({
      centerDistance: 0,
      groupSpread: 0,
      groupEnds: 1,
      plotted: 3,
      tens: 3,
    })
    const center = r.targetFace!.centers[0]
    s.ends[0].arrows = [0, 0.1, -0.1].map((x) => {
      const position = { x: center.x + x, y: center.y }
      return { position, score: r.scorePosition(position, 0) }
    })
    const stats = journeyStats(j, [s])
    expect(stats.distribution.M).toBe(2)
    expect(stats.arrowAverage).toBe(3)
    expect(stats.centerDistance).toBeCloseTo(4.4 / 3)
    expect(stats.groupSpread).toBeCloseTo(Math.sqrt((2 * 2.2 ** 2) / 3))
    expect(stats.tens).toBe(0)
  })
  it('requires at least three plotted arrows per end for spread and never invents button positions', () => {
    const j = goal(),
      s = journeySession(j)
    s.ends[0].arrows[0] = { score: 'X', position: { x: 0.05, y: 0 } }
    s.ends[0].arrows[1] = { score: 'X' }
    expect(journeyStats(j, [s])).toMatchObject({
      plotted: 1,
      centerDistance: 1,
      groupSpread: null,
      groupEnds: 0,
    })
    const field = {
      ...createJourney(rounds['nfaa-field-28']),
      name: 'Field journey',
    }
    const f = journeySession(field)
    f.ends[0].arrows[0] = { score: 'X', position: { x: 0, y: 0 } }
    expect(journeyStats(field, [f])).toMatchObject({
      centerDistance: null,
      groupSpread: null,
    })
  })
  it('validates goal range, real calendar dates, names, and metadata', () => {
    for (const patch of [
      { name: '' },
      { goalScore: 301 },
      { goalScore: -1 },
      { goalScore: NaN },
      { competitionDate: '2026-02-30' },
      { competitionDate: 'tomorrow' },
      { archived: 'yes' },
    ])
      expect(() => validateJourney({ ...goal(), ...patch })).toThrow()
    expect(
      validateJourney({ ...goal(), competitionDate: '2027-02-28' })
        .competitionDate
    ).toBe('2027-02-28')
  })
  it('round-trips journeys with session links and continues reading legacy v1 backups', () => {
    const j = goal(),
      s = journeySession(j)
    expect(parseArchive(JSON.stringify(makeBackup([s], [j])))).toEqual({
      sessions: [s],
      journeys: [j],
      equipment: [],
    })
    const old = createSession()
    expect(
      parseArchive(
        JSON.stringify({
          format: 'trueflight-backup',
          version: 1,
          sessions: [old],
        })
      )
    ).toEqual({ sessions: [old], journeys: [], equipment: [] })
    expect(parseBackup(JSON.stringify(makeBackup([old])))).toEqual([old])
  })
  it('rejects dangling links, duplicate journeys, and conflicting formats before import', () => {
    const j = goal(),
      s = journeySession(j)
    expect(() => parseArchive(JSON.stringify(makeBackup([s])))).toThrow()
    expect(() => parseArchive(JSON.stringify(makeBackup([s], [j, j])))).toThrow(
      'Duplicate'
    )
    const imported = parseArchive(JSON.stringify(makeBackup([s], [j])))
    expect(() =>
      assertJourneyLinks(imported.sessions, [{ ...j, targetFace: 'five-spot' }])
    ).toThrow()
  })
})
