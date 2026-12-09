import { sessionStats } from './scoring'
import { sessionRound } from './rounds'
import { matchesJourney } from './journeys'
import type { Journey, Session } from './types'

export function dashboardStats(
  sessions: Session[],
  journeys: Journey[],
  now = new Date()
) {
  const entries = sessions
    .map((session) => ({
      session,
      stats: sessionStats(session),
      round: sessionRound(session),
    }))
    .filter((e) => e.stats.count > 0)
    .sort(
      (a, b) =>
        b.session.createdAt.localeCompare(a.session.createdAt) ||
        a.session.id.localeCompare(b.session.id)
    )
  const active = journeys.filter((j) => !j.archived)
  const topJourney =
    entries
      .map((e) =>
        active.find(
          (j) => j.id === e.session.journeyId && matchesJourney(e.session, j)
        )
      )
      .find(Boolean) ??
    [...active].sort(
      (a, b) =>
        b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id)
    )[0]
  const groups = new Map<string, typeof entries>()
  for (const e of entries) {
    const key = JSON.stringify([
      e.round.id,
      e.round.targetFace?.id,
      e.round.customConfig ?? null,
    ])
    const group = groups.get(key) ?? []
    group.push(e)
    groups.set(key, group)
  }
  const cutoff = new Date(now)
  cutoff.setDate(cutoff.getDate() - 29)
  cutoff.setHours(0, 0, 0, 0)
  const recent = entries.filter(
    (e) =>
      new Date(e.session.createdAt) >= cutoff &&
      new Date(e.session.createdAt) <= now
  )
  return {
    entries,
    lastSession: entries[0]?.session,
    topJourney,
    arrows: entries.reduce((n, e) => n + e.stats.count, 0),
    completed: entries.filter((e) => e.stats.complete).length,
    recentArrows: recent.reduce((n, e) => n + e.stats.count, 0),
    practiceDays: new Set(
      recent.map((e) =>
        new Date(e.session.createdAt).toLocaleDateString('en-CA')
      )
    ).size,
    formats: [...groups].map(([key, values]) => {
      const completed = values.filter((e) => e.stats.complete).reverse()
      const scores = completed.map((e) => e.stats.total)
      const mean = (a: number[]) =>
        a.length ? a.reduce((x, y) => x + y, 0) / a.length : null
      const average = mean(scores)
      const previous = scores.length >= 6 ? mean(scores.slice(-6, -3)) : null
      const recentAverage = mean(scores.slice(-3))
      return {
        key,
        round: values[0].round,
        sessions: values.length,
        arrows: values.reduce((n, e) => n + e.stats.count, 0),
        completed,
        average,
        recentAverage,
        best: scores.length ? Math.max(...scores) : null,
        change: previous !== null ? recentAverage! - previous : null,
        spread:
          scores.length >= 2
            ? Math.sqrt(mean(scores.map((s) => (s - average!) ** 2))!)
            : null,
        max:
          values[0].round.ends *
          values[0].round.arrowsPerEnd *
          values[0].round.maxArrowScore,
      }
    }),
  }
}
