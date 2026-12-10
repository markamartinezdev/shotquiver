import {
  customRound,
  rounds,
  withTargetFace,
  sessionRound,
  endRound,
  validateCustom,
} from './rounds'
import { createSession, endStats, sessionDate, sessionStats } from './scoring'
import { validateEquipment } from './equipment'
import type {
  Journey,
  JourneyMilestone,
  RoundDefinition,
  Session,
} from './types'

function validDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    (value === '' ||
      (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(Date.parse(value)) &&
        new Date(value).toISOString().slice(0, 10) === value))
  )
}

export function journeyRound(j: Journey): RoundDefinition {
  const base =
    j.roundId === 'custom'
      ? customRound(j.customConfig!)
      : Object.hasOwn(rounds, j.roundId)
        ? rounds[j.roundId]
        : undefined
  if (!base) throw new Error('Unsupported journey round.')
  return withTargetFace(base, j.targetFace)
}

export function createJourney(round: RoundDefinition): Journey {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    name: '',
    roundId: round.customConfig ? 'custom' : round.id,
    targetFace: round.targetFace?.id ?? 'single',
    ...(round.customConfig
      ? { customConfig: structuredClone(round.customConfig) }
      : {}),
    competitionDate: '',
    goalScore: null,
    milestones: [],
    equipment: '',
    focus: '',
    archived: false,
    createdAt: now,
    updatedAt: now,
  }
}

export function validateJourney(value: unknown): Journey {
  if (!value || typeof value !== 'object') throw new Error('Invalid journey.')
  const j = value as Journey
  if (
    typeof j.id !== 'string' ||
    !j.id ||
    j.id.length > 100 ||
    typeof j.name !== 'string' ||
    !j.name.trim() ||
    j.name.length > 80 ||
    typeof j.equipment !== 'string' ||
    j.equipment.length > 120 ||
    typeof j.focus !== 'string' ||
    j.focus.length > 2000 ||
    typeof j.archived !== 'boolean' ||
    !validDate(j.competitionDate) ||
    typeof j.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(j.createdAt)) ||
    typeof j.updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(j.updatedAt))
  )
    throw new Error('Invalid journey details.')
  const round = journeyRound(j)
  if (
    j.goalScore !== null &&
    (!Number.isInteger(j.goalScore) ||
      j.goalScore < 1 ||
      j.goalScore > round.ends * round.arrowsPerEnd * round.maxArrowScore)
  )
    throw new Error('Goal score must be within this round’s maximum.')
  const values = j.milestones === undefined ? [] : j.milestones
  if (!Array.isArray(values) || values.length > 20)
    throw new Error('Use up to 20 milestones per journey.')
  const milestones: JourneyMilestone[] = values.map((m) => {
    if (
      !m ||
      (m.kind !== undefined && !['score', 'process'].includes(m.kind)) ||
      (m.requiredHits !== undefined &&
        (!Number.isInteger(m.requiredHits) ||
          m.requiredHits < 1 ||
          m.requiredHits > 100)) ||
      typeof m.id !== 'string' ||
      !m.id ||
      m.id.length > 100 ||
      typeof m.name !== 'string' ||
      !m.name.trim() ||
      m.name.length > 80 ||
      !Number.isInteger(m.score) ||
      m.score < 1 ||
      m.score > round.ends * round.arrowsPerEnd * round.maxArrowScore ||
      !validDate(m.targetDate)
    )
      throw new Error(
        'Each milestone needs a name, a valid score, and an optional valid date.'
      )
    return {
      id: m.id,
      name: m.name.trim(),
      score: m.score,
      targetDate: m.targetDate,
      ...(m.kind !== undefined ? { kind: m.kind } : {}),
      ...(m.requiredHits !== undefined ? { requiredHits: m.requiredHits } : {}),
    }
  })
  if (new Set(milestones.map((m) => m.id)).size !== milestones.length)
    throw new Error('Duplicate milestone.')
  return {
    id: j.id,
    name: j.name.trim(),
    roundId: j.roundId,
    targetFace: j.targetFace,
    ...(j.roundId === 'custom'
      ? { customConfig: validateCustom(j.customConfig) }
      : {}),
    competitionDate: j.competitionDate,
    goalScore: j.goalScore,
    milestones,
    equipment: j.equipment.trim(),
    ...(j.equipmentSetup !== undefined
      ? { equipmentSetup: validateEquipment(j.equipmentSetup) }
      : {}),
    focus: j.focus.trim(),
    archived: j.archived,
    createdAt: j.createdAt,
    updatedAt: j.updatedAt,
  }
}

export function matchesJourney(session: Session, journey: Journey): boolean {
  const a = sessionRound(session),
    b = journeyRound(journey)
  return (
    a.id === b.id &&
    a.targetFace?.id === b.targetFace?.id &&
    JSON.stringify(a.customConfig) === JSON.stringify(b.customConfig)
  )
}

export function journeySession(journey: Journey): Session {
  if (journey.archived)
    throw new Error('Restore this journey before starting practice.')
  const session = createSession(journeyRound(journey))
  return {
    ...session,
    journeyId: journey.id,
    ...(journey.equipmentSetup
      ? {
          equipmentSetup: structuredClone(journey.equipmentSetup),
          shaftDiameterMm:
            journey.equipmentSetup.arrowDiameterMm ?? session.shaftDiameterMm,
        }
      : {}),
  }
}

export function linkSessionsToJourney(
  sessions: Session[],
  journey: Journey,
  ids: string[]
): Session[] {
  if (journey.archived)
    throw new Error('Restore the journey before adding sessions.')
  const selected = new Set(ids)
  const found = sessions.filter((s) => selected.has(s.id))
  if (
    found.length !== selected.size ||
    found.some((s) => !matchesJourney(s, journey))
  )
    throw new Error(
      'Select only sessions with this journey’s round and target face.'
    )
  const now = new Date().toISOString()
  return sessions.map((s) =>
    selected.has(s.id) ? { ...s, journeyId: journey.id, updatedAt: now } : s
  )
}

export function assertJourneyLinks(sessions: Session[], journeys: Journey[]) {
  const byId = new Map(journeys.map((j) => [j.id, j]))
  for (const s of sessions)
    if (s.journeyId !== undefined) {
      const j = byId.get(s.journeyId)
      if (!j || !matchesJourney(s, j))
        throw new Error(
          'Session journey is missing or uses a different round or target face.'
        )
    }
}

const mean = (values: number[]) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null

export function journeyStats(journey: Journey, sessions: Session[]) {
  const round = journeyRound(journey)
  const entries = sessions
    .filter((s) => s.journeyId === journey.id && matchesJourney(s, journey))
    .map((session) => ({
      session,
      stats: sessionStats(session),
      date: sessionDate(session),
    }))
    .sort(
      (a, b) =>
        Date.parse(a.date) - Date.parse(b.date) ||
        a.session.id.localeCompare(b.session.id)
    )
  const completed = entries.filter((e) => e.stats.complete)
  const scores = completed.map((e) => e.stats.total)
  const average = mean(scores)
  const contexts = (['practice', 'competition', 'unspecified'] as const).map(
    (type) => {
      const subset = entries.filter(
        (e) => (e.session.context?.type ?? 'unspecified') === type
      )
      const finished = subset.filter((e) => e.stats.complete)
      return {
        type,
        sessions: subset.length,
        completed: finished.length,
        average: mean(finished.map((e) => e.stats.total)),
        best: finished.length
          ? Math.max(...finished.map((e) => e.stats.total))
          : null,
      }
    }
  )
  const recent = mean(scores.slice(-3))
  const previous = scores.length >= 6 ? mean(scores.slice(-6, -3)) : null
  const count = entries.reduce((sum, e) => sum + e.stats.count, 0)
  const total = entries.reduce((sum, e) => sum + e.stats.total, 0)
  const distribution = Object.fromEntries(round.scores.map((s) => [s, 0]))
  let plotted = 0,
    radiusTotal = 0,
    groupSquared = 0,
    groupArrows = 0,
    groupEnds = 0
  for (const { session } of entries)
    session.ends.forEach((end, index) => {
      for (const arrow of endStats(end, round).arrows)
        if (arrow) distribution[arrow.score]++
      // Field changes physical face and distance during the round; avoid pooling its groups.
      if (round.stations) return
      const face = endRound(session, index).targetFace!
      const points = end.arrows.flatMap((a) => {
        if (!a?.position) return []
        const p = a.position
        const c = face.centers.reduce((a, b) =>
          Math.hypot(p.x - a.x, p.y - a.y) <= Math.hypot(p.x - b.x, p.y - b.y)
            ? a
            : b
        )
        return [
          {
            x: ((p.x - c.x) * face.boardDiameterCm) / 2,
            y: ((p.y - c.y) * face.boardDiameterCm) / 2,
          },
        ]
      })
      for (const p of points) {
        plotted++
        radiusTotal += Math.hypot(p.x, p.y)
      }
      if (points.length >= 3) {
        const x = mean(points.map((p) => p.x))!,
          y = mean(points.map((p) => p.y))!
        for (const p of points) groupSquared += (p.x - x) ** 2 + (p.y - y) ** 2
        groupArrows += points.length
        groupEnds++
      }
    })
  return {
    entries,
    contexts,
    milestones: (journey.milestones ?? []).map((m) => {
      const hits =
        m.kind === 'process'
          ? entries.filter(
              (e) =>
                e.stats.count > 0 &&
                e.session.context?.processCompleted &&
                e.session.context.processMilestoneId === m.id
            )
          : completed.filter((e) => e.stats.total >= m.score)
      return {
        ...m,
        reachedAt: hits[(m.requiredHits ?? 1) - 1]?.date ?? null,
        hits: hits.length,
      }
    }),
    completed,
    count,
    average,
    recent,
    change: recent !== null && previous !== null ? recent - previous : null,
    best: scores.length ? Math.max(...scores) : null,
    latest: scores.at(-1) ?? null,
    spread:
      scores.length >= 2
        ? Math.sqrt(mean(scores.map((s) => (s - average!) ** 2))!)
        : null,
    goalHits:
      journey.goalScore === null
        ? 0
        : scores.filter((s) => s >= journey.goalScore!).length,
    arrowAverage: count ? total / count : null,
    distribution,
    missRate: count ? (distribution.M / count) * 100 : null,
    xs: entries.reduce((sum, e) => sum + e.stats.xs, 0),
    tens: entries.reduce((sum, e) => sum + e.stats.tens, 0),
    nines: entries.reduce((sum, e) => sum + e.stats.nines, 0),
    plotted,
    centerDistance: plotted ? radiusTotal / plotted : null,
    groupSpread: groupArrows ? Math.sqrt(groupSquared / groupArrows) : null,
    groupArrows,
    groupEnds,
    max: round.ends * round.arrowsPerEnd * round.maxArrowScore,
  }
}
