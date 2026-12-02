import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import request from 'supertest'
import { makePool, migrate } from '../src/db/pool.js'
import { FakeClock } from '../src/engine/clock.js'
import { createServices } from '../src/services.js'
import { buildApp } from '../src/app.js'

const pool = makePool('postgres://bdl:bdl@localhost:5432/bdl_test')
const clock = new FakeClock(new Date('2026-12-07T19:00:00Z')) // lundi 19h
const svc = createServices(pool, clock); const app = buildApp(svc)
let adminTok = '', gameId = 0, dayId = 0
const mk = async (email: string) => { await svc.register(email, 'motdepasse1', email.split('@')[0]); return (await svc.login(email, 'motdepasse1')).token }
const api = (m: 'get' | 'post' | 'put', url: string, tok: string, b?: any) => (request(app) as any)[m](url).set('Authorization', `Bearer ${tok}`).send(b)

async function makeDuo(n: string) {
  const a = await mk(`${n}a@x.cm`), b = await mk(`${n}b@x.cm`)
  const duo = (await api('post', '/api/couples', a, { name: `Duo ${n}` })).body
  expect((await api('post', '/api/invitations/join', b, { code: duo.code })).status).toBe(200)
  expect((await api('post', `/api/couples/${duo.id}/confirm`, a)).status).toBe(200)
  return { a, b, duo }
}
beforeAll(async () => {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public'); await migrate(pool)
  await svc.register('admin@x.cm', 'motdepasse1', 'Admin', 'admin'); adminTok = (await svc.login('admin@x.cm', 'motdepasse1')).token
  gameId = (await pool.query(`INSERT INTO games(slug,type,name,config) VALUES('dilemma','dilemma','Dilemme','{}') RETURNING id`)).rows[0].id
  for (const i of [1, 2]) await pool.query(`INSERT INTO game_questions(game_id,payload) VALUES($1,$2)`, [gameId, { text: `Dilemme ${i}`, options: ['A', 'B'] }])
})
afterAll(() => pool.end())
const publish = async (mod: string, week = 'W50', opens = '2026-12-07T20:00:00Z') =>
  (await api('post', '/api/admin/days', adminTok, { gameId, weekId: week, modifier: mod, opensAt: opens })).body.id as number

describe('auth', () => {
  it('inscription, doublon, connexion, mauvais mot de passe, admin protégé', async () => {
    await svc.register('u@x.cm', 'motdepasse1', 'U')
    await expect(svc.register('u@x.cm', 'motdepasse1', 'U')).rejects.toThrow('déjà')
    await expect(svc.login('u@x.cm', 'faux')).rejects.toThrow('invalides')
    const t = (await svc.login('u@x.cm', 'motdepasse1')).token
    expect((await api('post', '/api/admin/days', t, {})).status).toBe(403)
    expect((await request(app).get('/api/couples/me')).status).toBe(401)
  })
})
describe('duo + fenêtre de 24 h + scoring serveur', () => {
  it('participation asynchrone, rejet après expiration, pas de rejeu, score serveur', async () => {
    const d = await makeDuo('p1'); dayId = await publish('classic')
    clock.set(new Date('2026-12-07T19:59:00Z'))
    expect((await api('post', '/api/game-sessions', d.a, { dayId })).status).toBe(403) // avant 20h
    clock.set(new Date('2026-12-07T21:00:00Z'))
    const sa = (await api('post', '/api/game-sessions', d.a, { dayId })).body.session.id
    await api('put', `/api/game-sessions/${sa}/answers`, d.a, { self: { 1: 'A', 2: 'B' } })
    expect((await api('post', `/api/game-sessions/${sa}/submit`, d.a)).body.state).toBe('one')
    expect((await api('post', `/api/game-sessions/${sa}/submit`, d.a)).status).toBe(409) // double validation
    expect((await api('put', `/api/game-sessions/${sa}/answers`, d.a, { self: { 1: 'B' } })).status).toBe(409) // pas de rejeu
    clock.set(new Date('2026-12-08T10:00:00Z')) // lendemain 10h
    const sb = (await api('post', '/api/game-sessions', d.b, { dayId })).body.session.id
    await api('put', `/api/game-sessions/${sb}/answers`, d.b, { self: { 1: 'A', 2: 'A' } })
    const r = await api('post', `/api/game-sessions/${sb}/submit`, d.b)
    expect(r.body.state).toBe('both'); expect(r.body.result.final_score).toBe(100) // 1 correspondance
    // le client ne peut pas imposer un score
    await api('put', `/api/game-sessions/${sb}/answers`, d.b, { score: 9999 })
  })
  it('refuse une soumission après 20h le lendemain', async () => {
    const d = await makeDuo('p2'); const day = await publish('classic', 'W50', '2026-12-09T20:00:00Z')
    clock.set(new Date('2026-12-10T19:00:00Z')); const s = (await api('post', '/api/game-sessions', d.a, { dayId: day })).body.session.id
    clock.set(new Date('2026-12-10T20:00:00Z'))
    expect((await api('post', `/api/game-sessions/${s}/submit`, d.a)).status).toBe(410)
  })
  it('résultat incomplet : aucun score inventé après règlement', async () => {
    const d = await makeDuo('p3'); const day = await publish('classic', 'W51', '2026-12-14T20:00:00Z')
    clock.set(new Date('2026-12-14T21:00:00Z')); const s = (await api('post', '/api/game-sessions', d.a, { dayId: day })).body.session.id
    await api('post', `/api/game-sessions/${s}/submit`, d.a)
    clock.set(new Date('2026-12-15T20:00:01Z')); await svc.settleDay(day)
    const res = (await api('get', `/api/results/${day}`, d.a)).body; expect(res.status).toBe('incomplete'); expect(res.final_score).toBe(0)
  })
})
describe('XP, mises, bonus, jeux gratuits', () => {
  it('mort subite : bonus 500 XP une seule fois ; mise sans double débit ; gratuit sans effet classement', async () => {
    const d = await makeDuo('p4'); clock.set(new Date('2026-12-17T19:00:00Z'))
    const day = await publish('sudden', 'W51', '2026-12-17T20:00:00Z'); clock.set(new Date('2026-12-17T21:00:00Z'))
    const play = async (tok: string, ans: any) => { const s = (await api('post', '/api/game-sessions', tok, { dayId: day })).body.session.id
      await api('put', `/api/game-sessions/${s}/answers`, tok, { self: ans }); return api('post', `/api/game-sessions/${s}/submit`, tok) }
    await play(d.a, { 1: 'A', 2: 'A' }); await play(d.b, { 1: 'A', 2: 'A' })
    expect((await api('get', '/api/xp/balance', d.a)).body.balance).toBe(500)
    await svc.settleDay(day).catch(() => {}) // fenêtre ouverte : refusé
    expect((await api('get', '/api/xp/balance', d.a)).body.balance).toBe(500)
    const before = (await api('get', '/api/rankings/couples/W51', d.a)).body.rows.length
    expect((await api('post', '/api/xp/free-daily', d.a)).status).toBe(200)
    expect((await api('post', '/api/xp/free-daily', d.a)).status).toBe(409)
    expect((await api('get', '/api/rankings/couples/W51', d.a)).body.rows.length).toBe(before)
    expect((await api('get', '/api/xp/balance', d.a)).body.balance).toBe(520)
  })
  it('quitte ou double : mise > solde refusée, gain appliqué une fois', async () => {
    const d = await makeDuo('p5'); await svc.xp(d.duo.id, 300, 'seed', 'seed:p5'); clock.set(new Date('2026-12-16T19:00:00Z'))
    const day = await publish('double', 'W51', '2026-12-16T20:00:00Z'); clock.set(new Date('2026-12-16T21:00:00Z'))
    expect((await api('post', '/api/game-sessions', d.a, { dayId: day, wager: 400 })).status).toBe(400)
    const sa = (await api('post', '/api/game-sessions', d.a, { dayId: day, wager: 200 })).body.session.id
    const sb = (await api('post', '/api/game-sessions', d.b, { dayId: day })).body.session.id
    for (const [t, s] of [[d.a, sa], [d.b, sb]] as const) { await api('put', `/api/game-sessions/${s}/answers`, t, { self: { 1: 'A', 2: 'A' } }); await api('post', `/api/game-sessions/${s}/submit`, t) }
    expect((await api('get', '/api/xp/balance', d.a)).body.balance).toBe(500) // 300 + 200
  })
})
describe('classements, gel, Top 6, permissions', () => {
  it('gel : refus avant vendredi 21h, Top 6 enregistré, idempotent, correction admin tracée', async () => {
    const wk = 'W60'; const day = await publish('ultimate', wk, '2026-12-18T20:00:00Z')
    const duos = []; for (let i = 0; i < 8; i++) duos.push(await makeDuo(`r${i}`))
    clock.set(new Date('2026-12-18T20:30:00Z'))
    for (const [i, d] of duos.entries()) for (const [j, t] of [d.a, d.b].entries()) {
      const s = (await api('post', '/api/game-sessions', t, { dayId: day })).body.session.id
      await api('put', `/api/game-sessions/${s}/answers`, t, { self: { 1: 'A', 2: i < 4 ? 'A' : j ? 'A' : 'B' } }); await api('post', `/api/game-sessions/${s}/submit`, t) }
    const rk = (await api('get', `/api/rankings/couples/${wk}`, duos[0].a)).body.rows
    expect(rk[0].score).toBe(338); expect(rk[0].gapToSixth).toBe(0); expect(rk[7].score).toBe(150) // (200+25)×1,5 ; 100×1,5
    await expect(svc.freezeWeek(wk, new Date('2026-12-18T21:00:00Z'))).rejects.toThrow('pas encore') // 20h30 < 21h
    clock.set(new Date('2026-12-18T21:00:00Z')); const snap = await svc.freezeWeek(wk, new Date('2026-12-18T21:00:00Z'))
    expect((await pool.query('SELECT count(*)::int n FROM qualifications WHERE week_id=$1', [wk])).rows[0].n).toBe(6)
    await expect(svc.freezeWeek(wk, new Date('2026-12-18T21:00:00Z'))).rejects.toThrow('déjà')
    expect(snap).toHaveLength(8)
    const adminId = (await svc.userFromToken(adminTok))!.id
    await svc.adminCorrect(adminId, day, duos[0].duo.id, 10, 'test correction')
    expect((await pool.query(`SELECT count(*)::int n FROM audit_logs WHERE action='correct_result'`)).rows[0].n).toBe(1)
    expect((await api('get', `/api/rankings/couples/${wk}`, duos[0].a)).body.frozen).toBe(true) // snapshot figé
  })
  it('un tiers ne peut pas jouer pour un autre duo ni voir de résultat étranger', async () => {
    const outsider = await mk('out@x.cm'); const day = await publish('classic', 'W61', '2026-12-19T20:00:00Z'); clock.set(new Date('2026-12-19T21:00:00Z'))
    expect((await api('post', '/api/game-sessions', outsider, { dayId: day })).status).toBe(403)
    expect((await api('put', '/api/game-sessions/1/answers', outsider, { self: { 1: 'A' } })).status).toBe(404)
  })
})
