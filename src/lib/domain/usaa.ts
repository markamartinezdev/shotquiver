import { radialScore } from './geometry'
import type {
  Arrow,
  Position,
  RoundDefinition,
  Score,
  TargetFaceId,
  TargetRing,
} from './types'

// USA Archery Indoor Nationals format and World Archery Books 2/3.
// Checked November 17, 2026. Outdoor presets use senior distances.
const colors = ['#ffe552', '#ef3340', '#00b5e2', '#171717', '#ffffff']
const points = (s: Score) => (s === 'M' ? 0 : s === 'X' ? 10 : Number(s))

function ringsFor(round: RoundDefinition, triple: boolean): TargetRing[] {
  const indoor = round.family === 'usaa-indoor'
  const crop = triple ? 0.5 : !indoor && round.targetDiameterCm === 80 ? 0.6 : 1
  const rings: TargetRing[] = []
  if (!indoor)
    rings.push({
      radius: 0.05 / crop,
      score: 'X',
      fill: colors[0],
      stroke: '#171717',
      textColor: '#171717',
    })
  for (let i = 1; i <= Math.round(crop * 10); i++) {
    rings.push({
      radius: (i === 1 && round.innerTen ? 0.05 : i / 10) / crop,
      score: String(11 - i) as Score,
      fill: colors[Math.floor((i - 1) / 2)],
      stroke: i === 7 ? '#ffffff' : i === 6 ? colors[2] : '#171717',
      textColor: i === 7 || i === 8 ? '#ffffff' : '#171717',
    })
  }
  return rings
}

export function usaaFaceOptions(
  round: RoundDefinition
): { id: TargetFaceId; label: string }[] {
  if (round.family === 'usaa-outdoor')
    return [
      {
        id: 'single',
        label:
          round.targetDiameterCm === 80
            ? '80 cm six-ring face (5–10 + X)'
            : '122 cm full face (1–10 + X)',
      },
    ]
  return [
    { id: 'single', label: '40 cm single spot (1–10)' },
    { id: 'triangle-three-spot', label: '40 cm triangle three spot (6–10)' },
    {
      id: 'vertical-three-spot',
      label: '40 cm vertical three spot (6–10) · practice',
    },
  ]
}

function nearestSpot(p: Position, centers: Position[]) {
  let nearest = 0
  for (let i = 1; i < centers.length; i++)
    if (
      Math.hypot(p.x - centers[i].x, p.y - centers[i].y) <
      Math.hypot(p.x - centers[nearest].x, p.y - centers[nearest].y)
    )
      nearest = i
  return nearest
}

export function withUSAAFace(
  round: RoundDefinition,
  id: TargetFaceId
): RoundDefinition {
  const option = usaaFaceOptions(round).find((o) => o.id === id)
  if (!option)
    throw new Error('This target face is not supported by the round.')
  const triple = id !== 'single'
  const vertical = id === 'vertical-three-spot'
  // Three spots have 20 cm scoring diameters and 22 cm center separation.
  const boardDiameterCm = triple
    ? vertical
      ? 64
      : 44
    : round.targetDiameterCm === 80
      ? 48
      : round.targetDiameterCm
  const radius = triple ? 20 / boardDiameterCm : 1
  const centers = triple
    ? vertical
      ? [
          { x: 0, y: -22 / 32 },
          { x: 0, y: 0 },
          { x: 0, y: 22 / 32 },
        ]
      : [
          { x: 0, y: -Math.sqrt(3) / 4 },
          { x: -0.5, y: Math.sqrt(3) / 4 },
          { x: 0.5, y: Math.sqrt(3) / 4 },
        ]
    : [{ x: 0, y: 0 }]
  const rings = ringsFor(round, triple)
  return {
    ...round,
    rings,
    scores: [...new Set(rings.map((r) => r.score)), 'M'],
    targetFace: { id, label: option.label, radius, centers, boardDiameterCm },
    scorePosition: (p, shaft) => {
      const center = centers[nearestSpot(p, centers)]
      return radialScore(
        rings,
        boardDiameterCm * radius,
        { x: (p.x - center.x) / radius, y: (p.y - center.y) / radius },
        shaft
      )
    },
    // Preserve original arrow values/positions so editing or undo can restore scores.
    // Button-only entries are final judged scores; they have no assumed spot.
    scoreEnd: triple
      ? (arrows) => {
          const result = arrows.map((a) => (a ? { ...a } : null))
          const groups = centers.map(() => [] as number[])
          arrows.forEach((a, i) => {
            if (a?.position && a.score !== 'M')
              groups[nearestSpot(a.position, centers)].push(i)
          })
          for (const group of groups) {
            const keep = group.reduce(
              (lowest, i) =>
                points(arrows[i]!.score) < points(arrows[lowest]!.score)
                  ? i
                  : lowest,
              group[0]
            )
            for (const i of group)
              if (i !== keep)
                result[i] = { ...(arrows[i] as Arrow), score: 'M' }
          }
          return result
        }
      : undefined,
  }
}

function definition(
  config: Pick<
    RoundDefinition,
    | 'id'
    | 'name'
    | 'family'
    | 'ends'
    | 'arrowsPerEnd'
    | 'distance'
    | 'targetDiameterCm'
  > & { innerTen?: boolean }
): RoundDefinition {
  return withUSAAFace(
    {
      ...config,
      maxArrowScore: 10,
      points,
      rings: [],
      scores: [],
      scorePosition: () => 'M',
    },
    'single'
  )
}

export const usaaRounds: RoundDefinition[] = [
  ...[600, 1200].flatMap((max) =>
    [false, true].map((innerTen) =>
      definition({
        id: `usaa-indoor-${max}-${innerTen ? 'compound' : 'recurve'}`,
        name: `USA Archery Indoor ${max} · ${innerTen ? 'Compound' : 'Recurve / Barebow'}`,
        family: 'usaa-indoor',
        ends: max / 30,
        arrowsPerEnd: 3,
        distance: '18 meters',
        targetDiameterCm: 40,
        innerTen,
      })
    )
  ),
  ...[
    { bow: 'Recurve', distance: 70, diameter: 122 },
    { bow: 'Barebow', distance: 50, diameter: 122 },
    { bow: 'Compound', distance: 50, diameter: 80 },
  ].map(({ bow, distance, diameter }) =>
    definition({
      id: `usaa-outdoor-720-${bow.toLowerCase()}`,
      name: `USA Archery Outdoor 720 · ${bow}`,
      family: 'usaa-outdoor',
      ends: 12,
      arrowsPerEnd: 6,
      distance: `${distance} meters`,
      targetDiameterCm: diameter,
    })
  ),
]
