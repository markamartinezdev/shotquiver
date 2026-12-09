import { describe, expect, it } from 'vitest'
import { dashboardStats } from './dashboard'
import { createSession } from './scoring'
import { createJourney, journeySession } from './journeys'
import { indoor300, withTargetFace } from './rounds'

const now = new Date('2026-12-08T12:00:00')
function scored(day: number, complete = true) {
  const s = createSession(indoor300)
  s.createdAt = new Date(2026, 11, day, 10).toISOString()
  s.ends.forEach((e) => {
    e.committed = complete
    e.arrows = e.arrows.map(() => ({ score: '4' }))
  })
  return s
}
describe('Home dashboard', () => {
  it('excludes empty sessions and returns a useful empty state', () => {
    const d = dashboardStats([createSession()], [], now)
    expect(d.entries).toEqual([])
    expect(d.lastSession).toBeUndefined()
    expect(d.arrows).toBe(0)
    expect(d.formats).toEqual([])
  })
  it('counts independent and linked practice but compares only completed scores', () => {
    const a = scored(1),
      b = scored(2, false)
    b.journeyId = 'journey'
    const d = dashboardStats([a, b], [], now)
    expect(d.arrows).toBe(120)
    expect(d.completed).toBe(1)
    expect(d.lastSession?.id).toBe(b.id)
    expect(d.formats[0]).toMatchObject({
      average: 240,
      best: 240,
      sessions: 2,
      spread: null,
      change: null,
    })
  })
  it('keeps target faces separate and counts distinct recent shooting days', () => {
    const a = scored(1),
      b = scored(1),
      old = scored(2)
    old.createdAt = new Date(2026, 9, 1, 10).toISOString()
    const five = createSession(withTargetFace(indoor300, 'five-spot'))
    five.createdAt = new Date(2026, 11, 2, 10).toISOString()
    five.ends[0].arrows[0] = { score: '5' }
    const d = dashboardStats([a, b, old, five], [], now)
    expect(d.formats).toHaveLength(2)
    expect(d.practiceDays).toBe(2)
    expect(d.recentArrows).toBe(121)
  })
  it('selects the most recently practiced active Journey and skips archived ones', () => {
    const a = { ...createJourney(indoor300), name: 'A' },
      b = { ...createJourney(indoor300), name: 'B', archived: true }
    const s = scored(1)
    s.journeyId = a.id
    const later = scored(2)
    later.journeyId = b.id
    expect(dashboardStats([s, later], [a, b], now).topJourney?.id).toBe(a.id)
    const empty = journeySession(a)
    expect(dashboardStats([empty], [a, b], now).topJourney?.id).toBe(a.id)
    expect(dashboardStats([later], [b], now).topJourney).toBeUndefined()
  })
  it('calculates recent change chronologically and leaves source order unchanged', () => {
    const sessions = [6, 2, 4, 1, 5, 3].map((day) => {
      const s = scored(day)
      if (day > 3)
        s.ends.forEach((e) => (e.arrows = e.arrows.map(() => ({ score: '5' }))))
      return s
    })
    const ids = sessions.map((s) => s.id)
    const d = dashboardStats(sessions, [], now).formats[0]
    expect(d).toMatchObject({
      average: 270,
      recentAverage: 300,
      change: 60,
      spread: 30,
    })
    expect(sessions.map((s) => s.id)).toEqual(ids)
  })
})
