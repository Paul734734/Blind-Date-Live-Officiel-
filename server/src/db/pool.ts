import pg from 'pg'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** DATABASE_URL = chaîne de connexion Postgres de Supabase (Settings → Database). */
export function makePool(url = process.env.DATABASE_URL ?? 'postgres://bdl:bdl@localhost:5432/bdl') {
  const local = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)
  // `sslmode=` dans l'URL écraserait l'option ssl ci-dessous : on le retire.
  const clean = url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '')
  return new pg.Pool({ connectionString: clean, ssl: local ? undefined : { rejectUnauthorized: false } })
}

const MIGRATIONS = fileURLToPath(new URL('../../../supabase/migrations/', import.meta.url))
/**
 * Applique supabase/migrations/*.sql sur une base LOCALE (tests, développement hors Supabase).
 * Sur Supabase, les migrations s'appliquent via la CLI (`supabase db push`) ou l'éditeur SQL.
 * Les fichiers `*_supabase.sql` (stockage) sont ignorés : le schéma `storage` n'existe qu'en Supabase.
 */
export async function migrate(pool: pg.Pool) {
  for (const f of readdirSync(MIGRATIONS).filter((x) => x.endsWith('.sql') && !x.endsWith('_supabase.sql')).sort())
    await pool.query(readFileSync(MIGRATIONS + f, 'utf8'))
}
export async function tx<T>(pool: pg.Pool, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect()
  try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r }
  catch (e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
}
