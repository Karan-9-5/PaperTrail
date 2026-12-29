import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { openDb } from './db.ts'
import { createApp } from './app.ts'

const today = process.env.TODAY ?? '2027-01-11'
if (!/^\d{4}-\d\d-\d\d$/.test(today) || new Date(today).toISOString().slice(0,10) !== today)
  throw Error('TODAY must be a calendar date (YYYY-MM-DD)')
const publicOnly = process.env.PUBLIC_ONLY === '1'
const app = createApp(openDb(process.env.DB_FILE ?? 'orders.sqlite'), today, publicOnly)
app.get('/', c=>c.redirect(publicOnly ? '/track' : '/orders'))
app.get('/assets/*',serveStatic({root:'./dist'}))
const page = serveStatic({path:'./dist/index.html'})
if (!publicOnly) app.get('/orders',page)
app.get('/track',page)
serve({fetch:app.fetch,hostname:'127.0.0.1',port:Number(process.env.PORT ?? 3000)},
  info=>console.log('PaperTrail running at http://127.0.0.1:'+info.port))
