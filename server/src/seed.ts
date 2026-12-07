// Usage : npm run seed -- 2026-12-06   (le dimanche qui précède la semaine 1)
// Prérequis : migrations Supabase appliquées (supabase/migrations/0001_bdl_schema.sql).
import './env.js'
import { makePool } from './db/pool.js'
import { loadWeek, seedWeek } from './content.js'
import { freezeAt } from './calendar.js'
const sunday = process.argv[2]
if (!/^\d{4}-\d{2}-\d{2}$/.test(sunday ?? '') || new Date(`${sunday}T00:00:00Z`).getUTCDay() !== 0) { console.error('Donne un dimanche au format AAAA-MM-JJ, ex. 2026-12-06'); process.exit(1) }
const pool = makePool()
const r = await seedWeek(pool, loadWeek(1), sunday)
console.log(`Semaine 1 programmée (${r.weekId}) : ${r.daysCreated.length} manches. Gel : ${freezeAt(sunday).toISOString()}`)
await pool.end()
