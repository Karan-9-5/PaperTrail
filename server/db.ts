import { DatabaseSync } from 'node:sqlite'
import sample from '../orders.json' with { type: 'json' }

export function openDb(file: string) {
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS orders (
      reference TEXT PRIMARY KEY, customerName TEXT NOT NULL, email TEXT NOT NULL,
      service TEXT NOT NULL, receivedOn TEXT NOT NULL, stage TEXT NOT NULL,
      stageSince TEXT NOT NULL, neededBy TEXT, heldFrom TEXT, holdReason TEXT,
      version INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS history (
      id INTEGER PRIMARY KEY, reference TEXT NOT NULL REFERENCES orders(reference),
      actor TEXT NOT NULL, changedAt TEXT NOT NULL, workDate TEXT NOT NULL,
      previous TEXT NOT NULL, stage TEXT NOT NULL, reason TEXT
    );
  `)
  const insert = db.prepare(`INSERT INTO orders
    (reference, customerName, email, service, receivedOn, stage, stageSince, neededBy, heldFrom, holdReason)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(reference) DO NOTHING`)
  db.exec('BEGIN IMMEDIATE')
  for (const o of sample) {
    insert.run(o.reference, o.customerName, o.email.trim().toLowerCase(), o.service,
      o.receivedOn, o.stage, o.stageSince, o.neededBy, o.heldFrom, o.holdReason)
  }
  db.exec('COMMIT')
  return db
}
