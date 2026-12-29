export async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch('/api/'+path,body ? {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  } : {})
  const result = await response.json().catch(()=>null)
  if (!response.ok || !result) throw new Error(result?.error || 'Could not load data. Please retry.')
  return result
}
