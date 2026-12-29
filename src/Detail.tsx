import { useEffect, useRef, useState } from 'react'
import { nextStep, type Row, type Stage } from '../rules.ts'
import { date, stages } from './labels'
import { request } from './api'

type Entry = {
  id:number, previous:Stage, stage:Stage, actor:string,
  reason:string|null, changedAt:string, workDate:string
}
type Props = { order:Row, close:()=>void, update:(order:Row)=>void }

export default function Detail({order,close,update}:Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [actor,setActor] = useState('')
  const [reason,setReason] = useState('')
  const [history,setHistory] = useState<Entry[]>([])
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const path = 'orders/'+order.reference
  const next = nextStep(order.stage)

  useEffect(()=>{ dialog.current?.showModal() },[])

  // Reload history when the server returns a new version.
  useEffect(()=>{
    let active = true
    request<Entry[]>(path+'/history').then(entries=>{
      if (active) setHistory(entries)
    }).catch(()=>setError('Could not load history. Reopen to retry.'))
    return ()=>{active=false}
  },[path,order.version])

  async function save(action:string) {
    setBusy(true)
    setError('')
    try {
      const changed = await request<Row>(path,{action,actor,reason,version:order.version})
      update(changed)
      setReason('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return <dialog ref={dialog} aria-label="Order details" onCancel={close}>
    <div className="line">
      <strong>{order.reference}</strong>
      <button className="link" onClick={close}>Close</button>
    </div>
    <h2>{order.customerName}</h2>
    <p>{stages[order.stage]} · Due {date(order.due)}</p>
    {order.heldFrom && <p role="status">Paused at {stages[order.heldFrom]} · {order.holdReason || 'No reason recorded'}</p>}

    {order.stage!=='DELIVERED' && <>
      <label>Your name<input maxLength={80} value={actor} onChange={e=>setActor(e.target.value)}/></label>
      {next && <label>Reason for hold (only if pausing)
        <input maxLength={300} value={reason} onChange={e=>setReason(e.target.value)}/>
      </label>}
      {next ? <div className="actions">
        <button disabled={busy} className="primary" onClick={()=>save('advance')}>Move to {stages[next]}</button>
        <button disabled={busy} onClick={()=>save('hold')}>Put on hold</button>
      </div> : <button disabled={busy} className="primary" onClick={()=>save('resume')}>Resume order</button>}
    </>}

    {error && <p role="alert">{error}</p>}
    <h3>Order history</h3>
    {!history.length && <small>No changes since import.</small>}
    {history.map(h=><div className="event" key={h.id}>
      <b>{stages[h.previous]} to {stages[h.stage]}</b>
      {h.reason && <div>{h.reason}</div>}
      <small>{h.actor} · {date(h.workDate)} · {h.changedAt.slice(11,19)} UTC</small>
    </div>)}
  </dialog>
}
