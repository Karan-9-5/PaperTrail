export const targets = { POLICE_CERT: 10, APOSTILLE: 7, FINGERPRINT: 3 }
export const steps = ['RECEIVED','DOCS_CHECKED','SUBMITTED','ISSUED','DELIVERED'] as const
export type Step = typeof steps[number]
export type Stage = Step | 'ON_HOLD'
export type Order = {
  reference: string
  customerName: string
  email: string
  service: keyof typeof targets
  receivedOn: string
  stage: Stage
  stageSince: string
  neededBy: string | null
  heldFrom: Step | null
  holdReason: string | null
  version: number
}

export function afterWorkdays(start: string, days: number) {
  // UTC keeps the weekday the same in every time zone.
  const date = new Date(start + 'T00:00:00Z')
  while (days > 0) {
    date.setUTCDate(date.getUTCDate() + 1)
    const weekday = date.getUTCDay()
    if (weekday >= 1 && weekday <= 5) days--
  }
  return date.toISOString().slice(0,10)
}

export function summarize(order: Order, today: string) {
  const due = afterWorkdays(order.receivedOn, targets[order.service])
  let status = 'On track'
  if (order.stage === 'DELIVERED') status = 'Complete'
  else if (due < today) status = 'Late'
  else if (due <= afterWorkdays(today, 2)) status = 'At risk'

  let deadline = due
  if (order.neededBy && order.neededBy < due) deadline = order.neededBy
  return { ...order, due, status, deadline }
}
export type Row = ReturnType<typeof summarize>

export function priority(rows: Row[]) {
  return rows.filter(r => r.stage !== 'DELIVERED')
    .sort((a,b) => a.deadline.localeCompare(b.deadline)
      || a.stageSince.localeCompare(b.stageSince)
      || a.reference.localeCompare(b.reference))
    .slice(0,10)
}

export class InvalidMove extends Error {}

export function nextStep(stage: Stage) {
  if (stage === 'ON_HOLD' || stage === 'DELIVERED') return null
  return steps[steps.indexOf(stage) + 1]
}

export function move(order: Order, action: unknown, reason: unknown) {
  const {stage, heldFrom} = order
  if (stage === 'DELIVERED') throw new InvalidMove('Delivered orders are closed.')
  if (stage === 'ON_HOLD') {
    if (action !== 'resume' || !heldFrom) throw new InvalidMove('Resume this order first.')
    return { stage: heldFrom, heldFrom: null, holdReason: null }
  }
  if (action === 'hold') {
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 300)
      throw new InvalidMove('Enter a hold reason (1–300 characters).')
    return { stage:'ON_HOLD', heldFrom: stage, holdReason: reason.trim() }
  }
  if (action !== 'advance') throw new InvalidMove('Invalid action for this stage.')
  return {stage: nextStep(stage)!, heldFrom: null, holdReason: null}
}
