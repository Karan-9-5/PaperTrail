import test from 'node:test'
import assert from 'node:assert/strict'
import { afterWorkdays, priority, summarize, type Order } from '../rules.ts'
import orders from '../orders.json' with { type: 'json' }

const today = '2027-01-11'
const rows = orders.map(o => summarize({...o,version:0} as Order,today))

test('exclude receipt date, skip weekends and count New Year’s Day', () => {
  assert.equal(afterWorkdays('2026-12-31',1),'2027-01-01')
  assert.equal(afterWorkdays('2027-01-02',10),'2027-01-15')
  assert.equal(afterWorkdays('2027-01-08',2),'2027-01-12')
})
test('inclusive risk window, holds still age and delivered is closed', () => {
  assert.equal(rows[6].due,'2027-01-13')
  assert.equal(rows[9].due,'2027-01-08')
  assert.deepEqual(rows.map(r=>r.status), [
    'Late','At risk','At risk','On track','Complete','On track',
    'At risk','At risk','Late','Late','On track','Late'
  ])
  assert.equal(summarize(rows[0],rows[0].due).status,'At risk')
  assert.equal(summarize(rows[0],afterWorkdays(rows[0].due,1)).status,'Late')
})
test('top ten use earlier customer deadlines and deterministic tie breaks', () => {
  const picks = priority(rows.slice().reverse())
  assert.equal(picks.length,10)
  assert.equal(picks[0].reference,'PT-1009')
  assert.equal(picks.at(-1)?.reference,'PT-1006')
  assert.ok(picks.every(r=>r.stage!=='DELIVERED'))
  assert.equal(rows[10].deadline,'2027-01-14')
  assert.ok(picks.indexOf(rows[6]) < picks.indexOf(rows[7]))
})
