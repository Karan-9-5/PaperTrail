import test from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../server/db.ts'
import { createApp } from '../server/app.ts'

function setup(publicOnly=false) {
  const db = openDb(':memory:')
  const app = createApp(db,'2027-01-11',publicOnly)
  const post = (path:string, data:object) => app.request('/api/'+path,{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)
  })
  const update = (id:number,action:string,version=0,extra={}) =>
    post('orders/PT-'+id,{action,actor:'Sam',version,...extra})
  return {app,db,post,update}
}

test('direct API calls cannot skip, reopen, double-hold or omit required text',async()=>{
  const {update,app} = setup()
  for (const response of await Promise.all([
    update(1005,'hold',0,{reason:'x'}),update(1005,'advance'),update(1004,'hold',0,{reason:'x'}),
    update(1004,'advance'),update(1003,'resume'),update(1003,'advance',0,{stage:'ISSUED'}),
    update(1003,'hold',0,{reason:'  '}),update(1003,'advance',0,{actor:' '})
  ])) assert.equal(response.status,400)
  assert.deepEqual(await (await app.request('/api/orders/PT-1003/history')).json(),[])
})
test('advance, hold, resume, stale request and history', async()=>{
  const {update,app} = setup()
  assert.equal((await (await update(1002,'advance')).json()).stage,'SUBMITTED')
  assert.equal((await update(1002,'advance')).status,409)
  assert.equal((await (await update(1002,'hold',1,{reason:'Missing ID'})).json()).heldFrom,'SUBMITTED')
  const resumed = await (await update(1002,'resume',2)).json()
  assert.equal(resumed.stage,'SUBMITTED')
  assert.equal(resumed.holdReason,null)
  const log = await (await app.request('/api/orders/PT-1002/history')).json()
  assert.equal(log.length,3)
  assert.equal(log[1].reason,'Missing ID')
  assert.equal(log[0].actor,'Sam')
  assert.ok(Date.parse(log[0].changedAt))
  assert.equal((await (await update(1009,'resume')).json()).stage,'DOCS_CHECKED')
})
test('history failure rolls back the stage update',async()=>{
  const {app,db,update} = setup()
  app.onError((_,c)=>c.text('Failed',500))
  db.exec('DROP TABLE history')
  assert.equal((await update(1001,'advance')).status,500)
  assert.equal(db.prepare("SELECT version FROM orders WHERE reference='PT-1001'").get()?.version,0)
})
test('public mode omits staff routes and exposes only a message',async()=>{
  const {app,post,update} = setup(true)
  assert.equal((await app.request('/api/orders')).status,404)
  assert.equal((await update(1001,'advance')).status,404)
  const track = (reference:string,email:string)=>post('track',{reference,email})
  assert.equal((await track('pt-1003',' mei.tanaka@example.COM ')).status,200)
  const result = await (await track('PT-1004','lucas.pereira@example.com')).json()
  assert.deepEqual(Object.keys(result),['message'])
  assert.doesNotMatch(result.message,/passport/i)
  assert.deepEqual(await (await track('PT-1004','wrong')).json(),await (await track('PT-0000','wrong')).json())
})
