import { Hono, type Context } from 'hono'
import type { DatabaseSync } from 'node:sqlite'
import { InvalidMove, move, summarize, type Order, type Stage } from '../rules.ts'

const messages: Record<Stage,string> = {
  RECEIVED: 'We’ve received your order. We’ll check your documents next.',
  DOCS_CHECKED: 'We’ve checked your documents and are getting your application ready to submit.',
  SUBMITTED: 'Your application has been submitted. We’re waiting for it to be processed.',
  ISSUED: 'Your document has been issued. Delivery is the next step.',
  DELIVERED: 'Your document has been delivered.',
  ON_HOLD: 'Your order is paused. Please contact support with your reference to find out what’s needed.'
}

async function body(c: Context) {
  if (c.req.header('content-type')?.split(';')[0] !== 'application/json') return {}
  const value = await c.req.json<Record<string,unknown>>().catch(() => null)
  return value && typeof value === 'object' ? value : {}
}
function clean(s: unknown) { return typeof s === 'string' ? s.trim() : '' }

export function createApp(db: DatabaseSync, today: string, publicOnly = false) {
  const app = new Hono()
  app.use('/api/*', async (c,next) => {
    c.header('Cache-Control','no-store')
    await next()
  })
  app.post('/api/track', async c => {
    const { reference, email } = await body(c)
    const match = db.prepare('SELECT stage FROM orders WHERE reference=? AND email=?')
      .get(clean(reference).toUpperCase(),clean(email).toLowerCase())
    if (!match) return c.json({error:'Check your order reference and email and try again.'},404)
    return c.json({message: messages[match.stage as Stage]})
  })
  if (publicOnly) return app

  const find = (ref: string) => db.prepare('SELECT * FROM orders WHERE reference=?').get(ref) as Order | undefined
  app.get('/api/orders', c => {
    const orders = db.prepare('SELECT * FROM orders ORDER BY reference').all() as unknown as Order[]
    return c.json({today, rows: orders.map(o=>summarize(o,today))})
  })
  app.get('/api/orders/:ref/history', c => {
    const ref = c.req.param('ref')
    if (!find(ref)) return c.json({error:'Unknown order.'},404)
    return c.json(db.prepare('SELECT * FROM history WHERE reference=? ORDER BY id DESC').all(ref))
  })
  app.post('/api/orders/:ref', async c => {
    const ref = c.req.param('ref')
    const input = await body(c)
    const actor = clean(input.actor)
    if (!actor || actor.length > 80) return c.json({error:'Enter your name (1–80 characters).'},400)
    if (Object.keys(input).some(k=>!['actor','action','reason','version'].includes(k)))
      return c.json({error:'Unexpected field. The server chooses the destination.'},400)

    db.exec('BEGIN IMMEDIATE')
    try {
      const order = find(ref)
      if (!order) {
        db.exec('ROLLBACK')
        return c.json({error:'Unknown order.'},404)
      }
      if (order.version !== input.version) {
        db.exec('ROLLBACK')
        return c.json({error:'This order changed. Reload the page to review it.'},409)
      }
      const change = move(order,input.action,input.reason)
      db.prepare(`UPDATE orders SET stage=?, stageSince=?, heldFrom=?, holdReason=?,
        version=version+1 WHERE reference=?`).run(change.stage,today,change.heldFrom,change.holdReason,ref)
      db.prepare(`INSERT INTO history (reference,actor,changedAt,workDate,previous,stage,reason)
        VALUES (?,?,?,?,?,?,?)`).run(ref,actor,new Date().toISOString(),today,order.stage,change.stage,
          change.holdReason ?? order.holdReason)
      const updated = summarize(find(ref)!,today)
      db.exec('COMMIT')
      return c.json(updated)
    } catch (error) {
      db.exec('ROLLBACK')
      if (error instanceof InvalidMove) return c.json({error:error.message},400)
      throw error
    }
  })
  return app
}
