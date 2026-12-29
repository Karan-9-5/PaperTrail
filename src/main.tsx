import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { priority, type Row } from '../rules.ts'
import { date, stages, service } from './labels'
import { request } from './api'
import Detail from './Detail'
import Track from './Track'
import './style.css'

function Orders() {
  const [rows,setRows] = useState<Row[]>([])
  const [today,setToday] = useState('')
  const [failed,setFailed] = useState(false)
  const [stage,setStage] = useState('')
  const [status,setStatus] = useState('')
  const [topTen,setTopTen] = useState(false)
  const [selected,select] = useState('')

  useEffect(()=>{
    request<{rows:Row[],today:string}>('orders').then(data=>{
      setRows(data.rows)
      setToday(data.today)
    }).catch(()=>setFailed(true))
  },[])

  if (failed) return <main>Could not load orders. Please refresh.</main>
  if (!today) return <main>Loading orders…</main>

  const chosen = rows.find(order=>order.reference===selected)
  const filtered = rows.filter(order=>
    (!stage || order.stage===stage) && (!status || order.status===status)
  )
  const shown = topTen ? priority(rows) : filtered

  function update(changed:Row) {
    setRows(rows.map(order=>order.reference===changed.reference ? changed : order))
  }

  return <main>
    <div className="line">
      <div><h1>{topTen?'Priority 10':'Orders'}</h1><span>{date(today)}</span></div>
      <button className="primary" onClick={()=>setTopTen(!topTen)}>
        {topTen?'Back to orders':'Priority 10'}
      </button>
    </div>
    <section>
      {topTen ? <p>Open orders sorted by the earlier of the due date and customer’s requested date.</p> :
        <div className="filters">
          <select aria-label="Stage" value={stage} onChange={e=>setStage(e.target.value)}>
            <option value="">All stages</option>
            {Object.entries(stages).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
          <select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option>Late</option>
            <option>At risk</option>
          </select>
        </div>}
      <div className="scroll">
        <table>
          <thead><tr>
            <th>Reference</th><th>Customer</th><th>Service</th><th>Stage</th>
            <th>Due date</th>{topTen && <th>Needed by</th>}<th>Status</th>
          </tr></thead>
          <tbody>{shown.map(order=><tr key={order.reference}>
            <td><button className="link" onClick={()=>select(order.reference)}>{order.reference}</button></td>
            <td>{order.customerName}</td>
            <td>{service[order.service]}</td>
            <td>{stages[order.stage]}</td>
            <td>{date(order.due)}</td>
            {topTen && <td>{order.neededBy ? date(order.neededBy) : '—'}</td>}
            <td><span className="badge" data-status={order.status}>{order.status}</span></td>
          </tr>)}</tbody>
        </table>
      </div>
      {!shown.length && <p>No orders match these filters.</p>}
    </section>
    {chosen && <Detail order={chosen} close={()=>select('')} update={update}/>}
  </main>
}

const tracking = location.pathname==='/track'
if (tracking) document.title='Track your order · PaperTrail'
createRoot(document.getElementById('root')!).render(<>
  <header><div className="line">
    <strong>PaperTrail</strong>
    {!tracking && <a href="/track" target="_blank" rel="noopener">Customer view ↗</a>}
  </div></header>
  {tracking ? <Track/> : <Orders/>}
</>)
