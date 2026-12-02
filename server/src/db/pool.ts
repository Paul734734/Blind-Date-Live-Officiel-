import pg from 'pg'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
export const makePool = (url = process.env.DATABASE_URL ?? 'postgres://bdl:bdl@localhost:5432/bdl') => new pg.Pool({ connectionString: url })
export async function migrate(pool: pg.Pool) {
  await pool.query(readFileSync(fileURLToPath(new URL('./schema.sql', import.meta.url)), 'utf8'))
}
export async function tx<T>(pool: pg.Pool, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect()
  try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r }
  catch (e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
}
