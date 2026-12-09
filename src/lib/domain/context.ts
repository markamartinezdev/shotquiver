import type { SessionContext } from './types'
export const emptyContext = (): SessionContext => ({
  type: 'practice',
  equipment: '',
  conditions: '',
  focus: '',
  processMilestoneId: '',
  processCompleted: false,
})
export function validateContext(value: unknown): SessionContext {
  const c = value as SessionContext
  if (
    !c ||
    !['practice', 'competition'].includes(c.type) ||
    ['equipment', 'conditions', 'focus', 'processMilestoneId'].some(
      (k) =>
        typeof c[k as keyof SessionContext] !== 'string' ||
        String(c[k as keyof SessionContext]).length > 500
    ) ||
    typeof c.processCompleted !== 'boolean' ||
    (c.processCompleted && !c.processMilestoneId)
  )
    throw new Error('Invalid session context.')
  return {
    type: c.type,
    equipment: c.equipment,
    conditions: c.conditions,
    focus: c.focus,
    processMilestoneId: c.processMilestoneId,
    processCompleted: c.processCompleted,
  }
}
