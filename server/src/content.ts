import pg from 'pg'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { tx } from './db/pool.js'
import { opensAt, closesAt } from './calendar.js'

const CONTENT = fileURLToPath(new URL('../../content/season1/', import.meta.url))
export const loadJson = (name: string) => JSON.parse(readFileSync(CONTENT + name, 'utf8'))
export const loadWeek = (n: number) => loadJson(`week${String(n).padStart(2, '0')}.json`)

/** Charge une semaine de contenu (jeux, questions) et programme ses 10 manches. Idempotent. */
export async function seedWeek(pool: pg.Pool, week: any, sundayISO: string) {
  return tx(pool, async (c) => {
    const weekId = `S${week.season}W${String(week.week).padStart(2, '0')}`
    const created: number[] = []
    for (const [i, day] of week.days.entries()) {
      for (const r of day.rounds) {
        const g = r.game
        // Les manches B ne reçoivent que le multiplicateur ultime ; sudden/double ne visent que la manche A.
        const modifier = r.round === 'A' ? day.modifier : day.modifier === 'ultimate' ? 'ultimate' : 'classic'
        let game = (await c.query('SELECT id FROM games WHERE slug=$1 AND version=1', [g.slug])).rows[0]
        if (!game) {
          game = (await c.query('INSERT INTO games(slug,type,name,config) VALUES($1,$2,$3,$4) RETURNING id', [g.slug, g.type, g.name, { ...g.config, mechanic: g.mechanic, edition: g.edition, round: r.round }])).rows[0]
          for (const q of r.questions) await c.query('INSERT INTO game_questions(game_id,payload,answer_key) VALUES($1,$2,$3)', [game.id, q.payload, { key: q.key, meta: q.meta }])
        }
        const d = await c.query(`INSERT INTO competition_days(game_id,week_id,modifier,opens_at,closes_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT (game_id,opens_at) DO NOTHING RETURNING id`,
          [game.id, weekId, modifier, opensAt(sundayISO, i), closesAt(sundayISO, i)])
        if (d.rows[0]) created.push(d.rows[0].id)
      }
    }
    return { weekId, daysCreated: created }
  })
}
