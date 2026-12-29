export const service = {
  POLICE_CERT:'Police certificate', APOSTILLE:'Apostille', FINGERPRINT:'Fingerprinting'
}
export const stages = {
  RECEIVED:'Received', DOCS_CHECKED:'Documents checked', SUBMITTED:'Submitted',
  ISSUED:'Issued', DELIVERED:'Delivered', ON_HOLD:'On hold'
}

export function date(value:string) {
  return new Date(value).toLocaleDateString('en-GB',{
    day:'numeric', month:'short', year:'numeric', timeZone:'UTC'
  })
}
