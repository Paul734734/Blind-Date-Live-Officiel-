import pg from 'pg'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { migrate } from '../src/db/pool.js'
import { TokenVerifier } from '../src/auth.js'

export const TEST_DB = 'postgres://bdl:bdl@localhost:5432/bdl_test'

/** Base vierge : faux schéma auth Supabase + vraies migrations. */
export async function resetDb(pool: pg.Pool) {
  await pool.query(readFileSync(fileURLToPath(new URL('./supabase-stub.sql', import.meta.url)), 'utf8'))
  await migrate(pool)
}

/**
 * Comptes de test : insère dans auth.users (le déclencheur crée le profil, comme à une vraie inscription)
 * et renvoie un jeton factice reconnu par `verify`.
 */
export function testAuth(pool: pg.Pool) {
  const tokens = new Map<string, { id: string; email: string }>()
  const verify: TokenVerifier = async (t) => tokens.get(t) ?? null
  async function mk(email: string, role: 'user' | 'admin' = 'user') {
    const first = email.split('@')[0]
    const { rows } = await pool.query(`INSERT INTO auth.users(email, raw_user_meta_data) VALUES($1, $2) RETURNING id`, [email, { given_name: first }])
    if (role === 'admin') await pool.query(`UPDATE profiles SET role='admin' WHERE id=$1`, [rows[0].id])
    const token = `tok-${rows[0].id}`; tokens.set(token, { id: rows[0].id, email })
    return { id: rows[0].id as string, token }
  }
  return { verify, mk }
}
