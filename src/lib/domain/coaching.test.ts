import { describe, it, expect } from 'vitest'
import {
  createJourney,
  journeySession,
  journeyStats,
  validateJourney,
} from './journeys'
import { indoor300 } from './rounds'
import { emptyContext } from './context'
import { makeBackup, parseArchive } from '../data/backup'
import { coachReport, sessionCsv } from './reports'

function setup() {
  const j = {
    ...createJourney(indoor300),
    name: 'Preparation',
    milestones: [
      {
        id: 'score',
        name: 'Repeat 240',
        score: 240,
        targetDate: '',
        kind: 'score' as const,
        requiredHits: 2,
      },
      {
        id: 'process',
        name: 'Follow shot routine',
        score: 300,
        targetDate: '',
        kind: 'process' as const,
        requiredHits: 2,
      },
    ],
  }
  const a = journeySession(j),
    b = journeySession(j)
  a.createdAt = '2026-11-01T12:00:00Z'
  b.createdAt = '2026-11-02T12:00:00Z'
  for (const s of [a, b]) {
    s.ends.forEach((e) => {
      e.committed = true
      e.arrows = e.arrows.map(() => ({ score: '4' }))
    })
    s.context = {
      ...emptyContext(),
      processMilestoneId: 'process',
      processCompleted: true,
    }
  }
  return { j, a, b }
}
describe('Coaching tools', () => {
  it('separates practice, competition and unclassified rounds without including partial scores in averages', () => {
    const { j, a, b } = setup()
    b.context!.type = 'competition'
    const legacy = { ...a, id: 'legacy', context: undefined }
    const partial = structuredClone(b)
    partial.id = 'partial'
    partial.ends[0].committed = false
    const contexts = journeyStats(j, [a, b, legacy, partial]).contexts
    expect(contexts[0]).toMatchObject({ completed: 1, average: 240 })
    expect(contexts[1]).toMatchObject({
      sessions: 2,
      completed: 1,
      average: 240,
    })
    expect(contexts[2]).toMatchObject({
      sessions: 1,
      completed: 1,
      average: 240,
    })
  })
  it('requires repeated completed scores and dates achievement at the qualifying session', () => {
    const { j, a, b } = setup()
    expect(journeyStats(j, [a]).milestones[0].reachedAt).toBeNull()
    expect(journeyStats(j, [b, a]).milestones[0]).toMatchObject({
      hits: 2,
      reachedAt: b.createdAt,
    })
    b.ends[0].committed = false
    expect(journeyStats(j, [a, b]).milestones[0].hits).toBe(1)
  })
  it('counts process check-ins only with scored arrows, once per session', () => {
    const { j, a, b } = setup()
    b.ends.forEach((e) => {
      e.committed = false
      e.arrows.fill(null)
    })
    expect(journeyStats(j, [a, b]).milestones[1].hits).toBe(1)
    b.ends[0].arrows[0] = { score: 'M' }
    expect(journeyStats(j, [a, b]).milestones[1]).toMatchObject({
      hits: 2,
      reachedAt: b.createdAt,
    })
    b.context!.processMilestoneId = 'other'
    expect(journeyStats(j, [a, b]).milestones[1].hits).toBe(1)
  })
  it('round trips context and milestone criteria; rejects malformed imports', () => {
    const { j, a } = setup()
    const result = parseArchive(JSON.stringify(makeBackup([a], [j])))
    expect(result.sessions[0].context).toEqual(a.context)
    expect(result.journeys[0].milestones).toEqual(j.milestones)
    j.milestones[0].requiredHits = 0
    expect(() => validateJourney(j)).toThrow()
    a.context!.type = 'invalid' as 'practice'
    expect(() =>
      parseArchive(JSON.stringify(makeBackup([a], [{ ...j, milestones: [] }])))
    ).toThrow()
  })
  it('escapes reports, neutralizes spreadsheet formulas and excludes other journeys', () => {
    const { j, a } = setup()
    a.notes = '<script>alert(1)</script>'
    a.context!.focus = '=HYPERLINK("bad")'
    const other = {
      ...a,
      id: 'other',
      journeyId: 'other',
      notes: 'Excluded note',
    }
    const html = coachReport(j, [a, other])
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).not.toContain('Excluded note')
    expect(sessionCsv(j, [a])).toContain('"\'=HYPERLINK(""bad"")"')
  })
})
