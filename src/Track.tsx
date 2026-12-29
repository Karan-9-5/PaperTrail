import { useState } from 'react'
import { request } from './api'

export default function Track() {
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)

  async function check(form: HTMLFormElement) {
    const data = new FormData(form)
    setBusy(true)
    try {
      const result = await request<{message:string}>('track',{
        reference:data.get('reference'), email:data.get('email')
      })
      setMessage(result.message)
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return <main className="track">
    <h1>Track your order</h1>
    <p>Enter the details from your order confirmation.</p>
    <form onSubmit={e=>{e.preventDefault(); check(e.currentTarget)}} onChange={()=>setMessage('')}>
      <label>Order reference<input disabled={busy} required name="reference" placeholder="PT-1001"/></label>
      <label>Email address<input disabled={busy} required name="email" type="email" placeholder="you@example.com"/></label>
      <button disabled={busy} className="primary">Check status</button>
    </form>
    {message && <p role="status">{message}</p>}
  </main>
}
