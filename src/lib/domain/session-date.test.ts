import { expect, it } from 'vitest'
import { makeBackup, parseBackup } from '../data/backup'
import { dashboardStats } from './dashboard'
import { commitEnd, createSession, sessionDate } from './scoring'

it('dates a round by its final saved end across days, backup, and later edits', () => {
  const started = '2026-12-26T14:00:00.000Z'
  const finished = '2026-12-27T16:00:00.000Z'
  const session = createSession()
  session.createdAt = started
  for (const end of session.ends) end.arrows.fill({ score: '5' })
  let current = session
  for (let i = 0; i < session.ends.length - 1; i++)
    current = commitEnd(current, i, new Date(started))
  expect(sessionDate(current)).toBe(started)
  expect(current.completedAt).toBeUndefined()
  const complete = commitEnd(
    current,
    session.ends.length - 1,
    new Date(finished)
  )
  const edited = commitEnd(complete, 0, new Date('2026-12-29T16:00:00.000Z'))
  const [restored] = parseBackup(JSON.stringify(makeBackup([edited])))
  expect(restored.createdAt).toBe(started)
  expect(sessionDate(restored)).toBe(finished)
  const newerStart = {
    ...session,
    id: 'newer-start',
    createdAt: '2026-12-27T15:00:00.000Z',
  }
  expect(dashboardStats([newerStart, restored], []).lastSession?.id).toBe(
    restored.id
  )
  expect(sessionDate({ ...restored, completedAt: undefined })).toBe(started)
})
