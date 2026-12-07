import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import pg from 'pg'
import { makePool } from '../src/db/pool.js'
import { resetDb, TEST_DB } from './helpers.js'

// Ces tests exécutent la VRAIE migration et se placent dans la peau d'un client Supabase :
// rôle `authenticated` + auth.uid() = l'utilisateur, donc la RLS s'applique comme en production.
const pool = makePool(TEST_DB)
async function as<T>(userId: string, fn: (q: (sql: string, p?: any[]) => Promise<pg.QueryResult>) => Promise<T>): Promise<T> {
  const c = await pool.connect()
  try {
    await c.query('BEGIN'); await c.query('SET LOCAL ROLE authenticated'); await c.query(`SELECT set_config('request.jwt.claim.sub', $1, true)`, [userId])
    const r = await fn((sql, p) => c.query(sql, p)); await c.query('COMMIT'); return r
  } catch (e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
}
const signup = async (email: string, meta: object = {}) =>
  (await pool.query('INSERT INTO auth.users(email, raw_user_meta_data) VALUES($1,$2) RETURNING id', [email, meta])).rows[0].id as string
let A = '', B = '', C = ''
beforeAll(async () => { await resetDb(pool); A = await signup('a@x.cm', { given_name: 'Awa' }); B = await signup('b@x.cm', { full_name: 'Brice Nkot', picture: 'https://g.co/p.jpg' }); C = await signup('c@x.cm') })
afterAll(() => pool.end())

describe('inscription : profil créé automatiquement', () => {
  it('Google (nom complet + photo) et email sans métadonnées', async () => {
    const p = (await pool.query('SELECT id,email,first_name,avatar_url,role,onboarding_done FROM profiles ORDER BY email')).rows
    expect(p[0]).toMatchObject({ email: 'a@x.cm', first_name: 'Awa', role: 'user', onboarding_done: false })
    expect(p[1]).toMatchObject({ email: 'b@x.cm', first_name: 'Brice', avatar_url: 'https://g.co/p.jpg' })
    expect(p[2]).toMatchObject({ email: 'c@x.cm', first_name: '' })
  })
  it('changement d’email synchronisé', async () => {
    await pool.query(`UPDATE auth.users SET email='c2@x.cm' WHERE id=$1`, [C])
    expect((await pool.query('SELECT email FROM profiles WHERE id=$1', [C])).rows[0].email).toBe('c2@x.cm')
  })
})

describe('RLS : ce qu’un client peut et ne peut pas faire', () => {
  it('ne lit que son profil ; ne peut pas se promouvoir admin ni modifier le profil d’un autre', async () => {
    expect((await as(A, (q) => q('SELECT id FROM profiles'))).rows).toEqual([{ id: A }])
    await expect(as(A, (q) => q(`UPDATE profiles SET role='admin' WHERE id=$1`, [A]))).rejects.toThrow(/permission denied/)
    expect((await as(A, (q) => q(`UPDATE profiles SET city='Douala' WHERE id=$1`, [A]))).rowCount).toBe(1)
    expect((await as(A, (q) => q(`UPDATE profiles SET city='Hack' WHERE id=$1`, [B]))).rowCount).toBe(0)
    await expect(as(A, (q) => q(`INSERT INTO profiles(id) VALUES(gen_random_uuid())`))).rejects.toThrow(/permission denied/)
  })
  it('moteur de jeu inaccessible : clés de réponse, sessions, audit', async () => {
    for (const t of ['games', 'game_questions', 'game_sessions', 'audit_logs'])
      await expect(as(A, (q) => q(`SELECT * FROM ${t}`))).rejects.toThrow(/permission denied/)
    await expect(as(A, (q) => q(`INSERT INTO duos(code,owner_id,code_expires_at) VALUES('ZZZZZZ',$1,now())`, [A]))).rejects.toThrow(/permission denied/)
  })
  it('anon (non connecté) n’a accès à rien', async () => {
    const c = await pool.connect()
    try { await c.query('SET ROLE anon'); await expect(c.query('SELECT * FROM public.profiles')).rejects.toThrow(/permission denied/) } finally { await c.query('RESET ROLE'); c.release() }
  })
})

describe('duo : fonctions RPC', () => {
  let duoId = 0, code = ''
  it('créer un duo, un seul à la fois', async () => {
    const d = (await as(A, (q) => q('SELECT * FROM create_duo()'))).rows[0]
    duoId = d.id; code = d.code
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/); expect(d.status).toBe('pending')
    expect(new Date(d.code_expires_at).getTime() - Date.now()).toBeGreaterThan(47 * 3600e3)
    await expect(as(A, (q) => q('SELECT * FROM create_duo()'))).rejects.toThrow('Vous appartenez déjà à un duo actif.')
  })
  it('aperçu du code, refus du code invalide, de son propre code et d’un code expiré', async () => {
    expect((await as(B, (q) => q('SELECT lookup_duo_code($1) n', [code.toLowerCase()]))).rows[0].n).toBe('Awa')
    await expect(as(B, (q) => q(`SELECT lookup_duo_code('XXXXXX')`))).rejects.toThrow('Code invalide ou déjà utilisé.')
    await expect(as(A, (q) => q('SELECT * FROM request_join($1)', [code]))).rejects.toThrow('Vous appartenez déjà')
    await pool.query(`UPDATE duos SET code_expires_at = now() - interval '1 minute' WHERE id=$1`, [duoId])
    await expect(as(B, (q) => q('SELECT * FROM request_join($1)', [code]))).rejects.toThrow('Ce code a expiré')
    const renewed = (await as(A, (q) => q('SELECT * FROM renew_code()'))).rows[0]; code = renewed.code
    expect(new Date(renewed.code_expires_at).getTime()).toBeGreaterThan(Date.now())
  })
  it('demande → l’outsider ne voit rien → refus puis nouvelle demande → confirmation', async () => {
    const j = (await as(B, (q) => q('SELECT * FROM request_join($1)', [code]))).rows[0]
    expect(j).toMatchObject({ status: 'awaiting_confirm', partner_id: B })
    await expect(as(C, (q) => q('SELECT * FROM request_join($1)', [code]))).rejects.toThrow('Une demande est déjà en attente')
    expect((await as(C, (q) => q('SELECT * FROM duos'))).rows).toHaveLength(0)
    expect((await as(B, (q) => q('SELECT id FROM duos'))).rows).toHaveLength(1)
    expect((await as(A, (q) => q('SELECT * FROM respond_request(false)'))).rows[0]).toMatchObject({ status: 'pending', partner_id: null })
    await as(B, (q) => q('SELECT * FROM request_join($1)', [code])); await as(B, (q) => q('SELECT cancel_request()'))
    expect((await pool.query('SELECT status,partner_id FROM duos WHERE id=$1', [duoId])).rows[0]).toMatchObject({ status: 'pending', partner_id: null })
    await as(B, (q) => q('SELECT * FROM request_join($1)', [code]))
    const ok = (await as(A, (q) => q('SELECT * FROM respond_request(true)'))).rows[0]
    expect(ok.status).toBe('active'); expect(ok.activated_at).not.toBeNull()
    expect(ok.log.map((l: any) => l.text)).toContain('Duo confirmé par les deux partenaires')
  })
  it('partenaires : voient prénom/ville/photo de l’autre, jamais email ni date de naissance', async () => {
    const m = (await as(A, (q) => q('SELECT * FROM duo_mates()'))).rows
    expect(m).toHaveLength(1); expect(m[0]).toMatchObject({ id: B, first_name: 'Brice' }); expect(Object.keys(m[0])).not.toContain('email')
    expect((await as(C, (q) => q('SELECT * FROM duo_mates()'))).rows).toHaveLength(0)
  })
  it('messagerie : réservée aux deux membres, expéditeur non usurpable, accusés de lecture', async () => {
    await as(A, (q) => q(`INSERT INTO messages(duo_id,sender_id,body) VALUES($1,$2,'Salut')`, [duoId, A]))
    await expect(as(C, (q) => q(`INSERT INTO messages(duo_id,sender_id,body) VALUES($1,$2,'intrus')`, [duoId, C]))).rejects.toThrow(/row-level security/)
    await expect(as(B, (q) => q(`INSERT INTO messages(duo_id,sender_id,body) VALUES($1,$2,'usurpation')`, [duoId, A]))).rejects.toThrow(/row-level security/)
    expect((await as(C, (q) => q('SELECT * FROM messages'))).rows).toHaveLength(0)
    expect((await as(B, (q) => q('SELECT * FROM messages'))).rows).toHaveLength(1)
    await as(B, (q) => q('SELECT mark_messages_read($1)', [duoId])); await as(B, (q) => q('SELECT mark_messages_read($1)', [duoId]))
    expect((await pool.query('SELECT read_by FROM messages')).rows[0].read_by).toEqual([B]) // une seule fois
    await as(C, (q) => q('SELECT mark_messages_read($1)', [duoId]))
    expect((await pool.query('SELECT read_by FROM messages')).rows[0].read_by).toEqual([B])
  })
  it('timeline : l’auteur seul modifie/supprime', async () => {
    const id = (await as(A, (q) => q(`INSERT INTO posts(duo_id,author_id,body) VALUES($1,$2,'Souvenir') RETURNING id`, [duoId, A]))).rows[0].id
    expect((await as(B, (q) => q('SELECT * FROM posts'))).rows).toHaveLength(1)
    expect((await as(B, (q) => q(`UPDATE posts SET body='x' WHERE id=$1`, [id]))).rowCount).toBe(0)
    expect((await as(B, (q) => q('DELETE FROM posts WHERE id=$1', [id]))).rowCount).toBe(0)
    expect((await as(A, (q) => q(`UPDATE posts SET body='Modifié', edited_at=now() WHERE id=$1`, [id]))).rowCount).toBe(1)
    expect((await as(A, (q) => q('DELETE FROM posts WHERE id=$1', [id]))).rowCount).toBe(1)
  })
  it('nom/photo du duo modifiables par les membres, pas le statut ; inscriptions et paiements privés', async () => {
    expect((await as(B, (q) => q(`UPDATE duos SET name='Awa & Brice', photo_url='u' WHERE id=$1`, [duoId]))).rowCount).toBe(1)
    await expect(as(B, (q) => q(`UPDATE duos SET status='ended' WHERE id=$1`, [duoId]))).rejects.toThrow(/permission denied/)
    await as(A, (q) => q(`INSERT INTO event_registrations(user_id,event_id) VALUES($1,'e1')`, [A]))
    expect((await as(B, (q) => q('SELECT * FROM event_registrations'))).rows).toHaveLength(0)
    await expect(as(A, (q) => q(`INSERT INTO transactions(user_id,plan_id,amount,operator,phone,status) VALUES($1,'p',1,'o','6',  'paid')`, [A]))).rejects.toThrow(/row-level security/)
    await as(A, (q) => q(`INSERT INTO transactions(user_id,plan_id,amount,operator,phone,status) VALUES($1,'p',1,'o','6','failed')`, [A]))
    expect((await as(B, (q) => q('SELECT * FROM transactions'))).rows).toHaveLength(0)
  })
  it('quitter le duo : fin, chat fermé, on peut en recréer un', async () => {
    await as(B, (q) => q('SELECT leave_duo()'))
    expect((await pool.query('SELECT status FROM duos WHERE id=$1', [duoId])).rows[0].status).toBe('ended')
    await expect(as(A, (q) => q(`INSERT INTO messages(duo_id,sender_id,body) VALUES($1,$2,'x')`, [duoId, A]))).rejects.toThrow(/row-level security/)
    expect((await as(B, (q) => q('SELECT * FROM create_duo()'))).rows[0].status).toBe('pending')
  })
})
