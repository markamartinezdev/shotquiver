import type { Journey, Session } from './types'
import { journeyRound, journeyStats } from './journeys'

const escape = (value: unknown) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!
  )
const numeric = (n: number | null) => (n === null ? '—' : n.toFixed(2))
const csvCell = (value: unknown) => {
  let s = String(value ?? '')
  if (/^[\s]*[=+@-]/.test(s) || /^[\t\r\n]/.test(s)) s = "'" + s
  return '"' + s.replace(/"/g, '""') + '"'
}
export function sessionCsv(journey: Journey, sessions: Session[]) {
  const stats = journeyStats(journey, sessions)
  const rows: unknown[][] = [
    [
      'Journey',
      'Date (ISO)',
      'Type',
      'Complete',
      'Score',
      'Maximum',
      'Arrows',
      'Arrow average',
      'X',
      '10',
      '9',
      'Equipment',
      'Conditions',
      'Focus',
      'Process milestone',
      'Process met (self-reported)',
      'Notes',
    ],
  ]
  for (const { session: s, stats: t, date } of stats.entries)
    rows.push([
      journey.name,
      date,
      s.context?.type ?? 'Unspecified',
      t.complete,
      t.total,
      stats.max,
      t.count,
      t.count ? t.total / t.count : '',
      t.xs,
      t.tens,
      t.nines,
      s.equipmentSetup?.name ?? s.context?.equipment,
      s.context?.conditions,
      s.context?.focus,
      journey.milestones?.find((m) => m.id === s.context?.processMilestoneId)
        ?.name ?? '',
      s.context?.processCompleted ?? '',
      s.notes,
    ])
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
}
export function coachReport(journey: Journey, sessions: Session[]) {
  const s = journeyStats(journey, sessions),
    r = journeyRound(journey)
  const rows = (values: unknown[][]) =>
    values
      .map(
        (row) =>
          '<tr>' + row.map((v) => `<td>${escape(v)}</td>`).join('') + '</tr>'
      )
      .join('')
  const points = s.completed
    .map(
      (e, i) =>
        `${40 + (i * 520) / Math.max(1, s.completed.length - 1)},${180 - (e.stats.total / s.max) * 150}`
    )
    .join(' ')
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ShotQuiver coach report</title><style>body{font:16px system-ui;color:#193b3b;max-width:1000px;margin:32px auto;padding:16px}h1,h2{break-after:avoid}table{border-collapse:collapse;width:100%;margin:16px 0}td,th{border:1px solid #aaa;padding:8px;text-align:left;overflow-wrap:anywhere}p{white-space:pre-wrap}svg{max-width:600px;width:100%}article{break-inside:avoid}small{color:#465555}@media print{body{margin:0;font-size:11pt}}</style><h1>ShotQuiver · Coach report</h1><h2>${escape(journey.name)}</h2><p>${escape(r.name)} · ${escape(r.targetFace?.label)} · ${escape(r.distance)}
Competition date: ${escape(journey.competitionDate || 'Not set')}
Equipment baseline: ${escape(journey.equipmentSetup?.name || journey.equipment || 'Not recorded')}
Journey focus: ${escape(journey.focus || 'Not recorded')}</p><small>Generated ${escape(new Date().toISOString())}. Use your browser’s Print command to print or save as PDF. All data is local and self-recorded.</small>
<h2>Performance</h2><table>${rows([
    ['Completed rounds', s.completed.length],
    ['Scored arrows (all sessions)', s.count],
    ['Best completed score', s.best ?? '—'],
    ['Completed round average', numeric(s.average)],
    ['Last 3 completed rounds average (or fewer)', numeric(s.recent)],
    ['Change: last 3 vs previous 3 (requires 6)', numeric(s.change)],
    ['Completed score standard deviation (population)', numeric(s.spread)],
    ['Weighted arrow average (all sessions)', numeric(s.arrowAverage)],
    ['Miss rate %', numeric(s.missRate)],
    ['Mean distance from target center, cm', numeric(s.centerDistance)],
    ['Within-end group spread (RMS), cm', numeric(s.groupSpread)],
    ['Plotted arrows / qualifying group ends', `${s.plotted} / ${s.groupEnds}`],
  ])}</table><p>Round statistics use completed rounds only. Arrow statistics include unfinished sessions. Group spread uses ends with at least 3 plotted arrows; Field groups are not pooled. Small samples and manually plotted positions limit interpretation.</p>
<h2>Completed score trend</h2>${
    s.completed.length
      ? `<svg viewBox="0 0 600 210" role="img" aria-label="Completed round scores in chronological order"><path d="M40 30 V180 H570" fill="none" stroke="#777"/><text x="0" y="35">${s.max}</text><text x="12" y="180">0</text><polyline points="${points}" fill="none" stroke="#197c78" stroke-width="3"/>${points
          .split(' ')
          .map((p) => {
            const [x, y] = p.split(',')
            return `<circle cx="${x}" cy="${y}" r="4" fill="#197c78"/>`
          })
          .join('')}</svg>`
      : '<p>No completed rounds yet.</p>'
  }<p>Chronological session order, full score scale. Exact dates and scores appear below.</p>
<h2>Milestones</h2><table><tr><th>Milestone</th><th>Criteria</th><th>Progress</th><th>Target date</th><th>Reached on session date</th></tr>${rows(s.milestones.map((m) => [m.name, m.kind === 'process' ? 'Self-reported process check-in' : `Completed score ≥ ${m.score}`, `${m.hits} / ${m.requiredHits ?? 1}`, m.targetDate, m.reachedAt ?? 'In progress']))}</table>
<h2>Session review</h2>${s.entries
    .map(
      ({
        session: e,
        stats: t,
        date,
      }) => `<article><h3>${escape(new Date(date).toLocaleDateString())} · ${escape(e.context?.type ?? 'Type not recorded')} · ${t.total}/${s.max} (${t.complete ? 'Complete' : 'Unfinished'})</h3><p>Arrows: ${t.count} · Average: ${numeric(t.count ? t.total / t.count : null)} · X: ${t.xs} · 10: ${t.tens} · 9: ${t.nines}
Equipment: ${escape(e.equipmentSetup?.name || e.context?.equipment || 'Not recorded')}
Conditions: ${escape(e.context?.conditions || 'Not recorded')}
Focus: ${escape(e.context?.focus || 'Not recorded')}
Process check-in: ${escape(journey.milestones?.find((m) => m.id === e.context?.processMilestoneId)?.name ?? 'None')} · ${e.context?.processCompleted ? 'Met (self-reported)' : 'Not marked met'}
Notes: ${escape(e.notes || 'None')}</p></article>`
    )
    .join('')}<p>ShotQuiver — Every arrow counts.</p></html>`
}
export function downloadReport(content: string, name: string, type: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: `${type};charset=utf-8` })
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
