export type Score = 'X' | 'M' | `${number}`
export interface Position {
  x: number
  y: number
}
export interface Arrow {
  score: Score
  position?: Position
}
export interface End {
  arrows: (Arrow | null)[]
  committed: boolean
}
export interface Session {
  equipmentSetup?: EquipmentSetup
  context?: SessionContext
  journeyId?: string
  targetFace?: TargetFaceId
  customConfig?: CustomConfig
  fieldOrder?: number[]
  id: string
  roundId: string
  createdAt: string
  completedAt?: string
  updatedAt: string
  notes: string
  shaftDiameterMm: number
  ends: End[]
}
export interface Journey {
  equipmentSetup?: EquipmentSetup
  milestones?: JourneyMilestone[]
  id: string
  name: string
  roundId: string
  targetFace: TargetFaceId
  customConfig?: CustomConfig
  competitionDate: string
  goalScore: number | null
  equipment: string
  focus: string
  archived: boolean
  createdAt: string
  updatedAt: string
}
export const bowTypes = [
  'Barebow',
  'Olympic recurve',
  'Compound',
  'Compound barebow',
  'Traditional bow',
  'Longbow',
  'Other',
] as const
export interface EquipmentSetup {
  id: string
  name: string
  bowType: (typeof bowTypes)[number]
  limbWeightLb: string
  arrowDiameterMm: number | null
  arrowLengthIn: string
  arrowSpine: string
  bowLengthIn: string
  arrowMaterial: string
  notes: string
}
export interface JourneyMilestone {
  kind?: 'score' | 'process'
  requiredHits?: number
  id: string
  name: string
  score: number
  targetDate: string
}
export interface SessionContext {
  type: 'practice' | 'competition'
  equipment: string
  conditions: string
  focus: string
  processMilestoneId: string
  processCompleted: boolean
}
export interface TargetRing {
  radius: number
  score: Score
  fill: string
  stroke: string
  textColor?: string
}
export interface RoundDefinition {
  targetFace?: TargetFace
  customConfig?: CustomConfig
  stations?: Station[]
  id: string
  name: string
  family:
    | 'indoor'
    | 'field'
    | 'hunter'
    | 'animal'
    | 'custom'
    | 'usaa-indoor'
    | 'usaa-outdoor'
  innerTen?: boolean
  scoreEnd?: (arrows: (Arrow | null)[]) => (Arrow | null)[]
  ends: number
  arrowsPerEnd: number
  maxArrowScore: number
  distance: string
  targetDiameterCm: number
  scores: readonly Score[]
  rings: readonly TargetRing[]
  points: (score: Score, arrowIndex?: number) => number
  scorePosition: (position: Position, shaftDiameterMm: number) => Score
}

export type TargetFaceId =
  | 'single'
  | 'five-spot'
  | 'four-face'
  | 'triangle-three-spot'
  | 'vertical-three-spot'
export interface TargetFace {
  id: TargetFaceId
  label: string
  centers: Position[]
  radius: number
  boardDiameterCm: number
}

export interface Station {
  distance: string
  targetDiameterCm: number
  instruction: string
}
export interface CustomConfig {
  id: string
  name: string
  ends: number
  arrowsPerEnd: number
  distance: number
  unit: 'yards' | 'meters' | 'feet'
  targetDiameterCm: number
  face: 'indoor' | 'field' | 'rings'
  maxScore: number
  useX: boolean
}
