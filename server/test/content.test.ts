import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import { makePool, migrate } from '../src/db/pool.js'
import { FakeClock } from '../src/engine/clock.js'
import { createServices } from '../src/services.js'
import { buildApp } from '../src/app.js'
import { loadJson, loadWeek, seedWeek } from '../src/content.js'
import { opensAt, closesAt, freezeAt } from '../src/calendar.js'
import { scoreDuo, applyModifier, MODIFIERS } from '../src/engine/scoring.js'

const week = loadWeek(1), mechanics = loadJson('mechanics.json'), cal = loadJson('calendar.json')

describe('calendrier', () => {
  it('jeu du lundi : dimanche 20 h (Cameroun) → lundi 20 h ; vendredi 20 h ; gel vendredi 21 h', () => {
    expect(opensAt('2026-12-06', 0).toISOString()).toBe('2026-12-06T19:00:00.000Z')
    expect(closesAt('2026-12-06', 0).toISOString()).toBe('2026-12-07T19:00:00.000Z')
    expect(closesAt('2026-12-06', 4).toISOString()).toBe('2026-12-11T19:00:00.000Z')
    expect(freezeAt('2026-12-06').toISOString()).toBe('2026-12-11T20:00:00.000Z')
    expect(freezeAt('2026-12-06') > closesAt('2026-12-06', 4)).toBe(true) // le gel suit la fermeture du dernier jeu
  })
})
describe('catalogue et saison', () => {
  it('13 semaines, 5 jeux par jour ouvré, toutes les mécaniques existent et ont des règles', () => {
    const ids = new Set(mechanics.map((m: any) => m.id)); expect(cal.weeks).toHaveLength(13)
    for (const w of cal.weeks) { expect(w.days).toHaveLength(5); for (const d of w.days) { expect(ids.has(d.roundA)).toBe(true); expect(ids.has(d.roundB)).toBe(true) } }
    for (const m of mechanics) { expect(m.rules.length).toBeGreaterThanOrEqual(3); expect(m.scoring.length).toBeGreaterThan(10); expect(m.countdown).toBeGreaterThan(0) }
  })
  it('aucune mécanique principale ne revient avant 4 semaines', () => {
    const last: Record<string, number> = {}; let gap = 99
    for (const w of cal.weeks) for (const d of w.days) { if (last[d.roundA] !== undefined) gap = Math.min(gap, w.week - last[d.roundA]); last[d.roundA] = w.week }
    expect(gap).toBeGreaterThanOrEqual(4)
  })
  it('chaque jour de la semaine 1 : manche A = 70 et manche B = 30 à jeu parfait, vendredi ×1,5 = 150', () => {
    for (const day of week.days) {
      let total = 0
      for (const r of day.rounds) {
        const qs = r.questions.map((q: any, i: number) => ({ id: `q${i}`, key: q.key, meta: q.meta }))
        const t = r.game.type, cfg = r.game.config
        const self: Record<string, any> = {}, guess: Record<string, any> = {}
        qs.forEach((q: any, i: number) => {
          if (t === 'budget') self[q.id] = r.questions[i].meta.target
          else if (t === 'daily_fact' || t === 'truefalse') self[q.id] = q.key
          else { self[q.id] = 'A'; guess[q.id] = 'A' }
        })
        let A: any = { self, guess }, B: any = { self, guess }
        if (t === 'validated_task') { A = { self: { text: 'un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze alpha', done: true }, validates: true }; B = { self: { text: 'autre texte complètement différent avec au moins quinze mots pour passer le contrôle de longueur minimale ici', done: true }, validates: true } }
        if (t === 'enigma') { A = { self: { answer: 'Mireille' } }; B = { self: {} } }
        const modifier = r.round === 'A' ? day.modifier : day.modifier === 'ultimate' ? 'ultimate' : 'classic'
        const res = applyModifier(scoreDuo(t, cfg, qs, A, B), MODIFIERS[modifier], 'both')
        expect(res.raw).toBe(r.maxPoints)
        total += res.final
      }
      expect(total).toBe(day.day === 'friday' ? 150 : 100)
    }
  })
})

describe('semaine 1 de bout en bout (API)', () => {
  const pool = makePool('postgres://bdl:bdl@localhost:5432/bdl_test')
  const clock = new FakeClock(new Date('2026-12-06T19:30:00Z'))
  const svc = createServices(pool, clock), app = buildApp(svc)
  const api = (m: 'get' | 'post' | 'put', url: string, tok: string, b?: any) => (request(app) as any)[m](url).set('Authorization', `Bearer ${tok}`).send(b)
  const mk = async (e: string) => { await svc.register(e, 'motdepasse1', e.split('@')[0]); return (await svc.login(e, 'motdepasse1')).token }
  const dayOf = async (slug: string) => (await pool.query(`SELECT d.id FROM competition_days d JOIN games g ON g.id=d.game_id WHERE g.slug=$1`, [slug])).rows[0].id as number
  async function duo(n: string) {
    const a = await mk(`${n}a@w.cm`), b = await mk(`${n}b@w.cm`)
    const d = (await api('post', '/api/couples', a, { name: `Duo ${n}` })).body
    await api('post', '/api/invitations/join', b, { code: d.code }); await api('post', `/api/couples/${d.id}/confirm`, a); return { a, b, d }
  }
  const start = async (tok: string, dayId: number) => (await api('post', '/api/game-sessions', tok, { dayId })).body
  beforeAll(async () => { await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public'); await migrate(pool); await seedWeek(pool, week, '2026-12-06') })
  afterAll(() => pool.end())

  it('semaine programmée idempotente : 10 manches', async () => {
    expect((await pool.query('SELECT count(*)::int n FROM competition_days')).rows[0].n).toBe(10)
    expect((await seedWeek(pool, week, '2026-12-06')).daysCreated).toHaveLength(0)
  })
  it('lundi : Miroir parfait à 70, sans fuite des clés secrètes', async () => {
    const p = await duo('m'); const day = await dayOf('miroir-parfait-s1w1')
    const sa = await start(p.a, day), sb = await start(p.b, day)
    for (const [t, s] of [[p.a, sa], [p.b, sb]] as const) {
      const ids = s.questions.map((q: any) => q.id); const m = Object.fromEntries(ids.map((i: string) => [i, 'A']))
      await api('put', `/api/game-sessions/${s.session.id}/answers`, t, { self: m, guess: m })
    }
    await api('post', `/api/game-sessions/${sa.session.id}/submit`, p.a)
    const r = await api('post', `/api/game-sessions/${sb.session.id}/submit`, p.b)
    expect(r.body.result.final_score).toBe(70)
    const budgetDay = await dayOf('juste-budget-s1w1'); clock.set(new Date('2026-12-08T19:30:00Z'))
    const bq = JSON.stringify((await start(p.a, budgetDay)).questions)
    expect(bq).not.toMatch(/target|6500|closePct|verifyBeforeLaunch/)
  })
  it('jeudi, mort subite : une divergence élimine, les survivants gagnent +500 XP une seule fois', async () => {
    clock.set(new Date('2026-12-09T19:30:00Z')); const day = await dayOf('dilemme-s1w1')
    const bad = await duo('s1'), good = await duo('s2')
    const play = async (t: string, pick: (i: number) => string) => { const s = await start(t, day)
      const self = Object.fromEntries(s.questions.map((q: any, i: number) => [q.id, pick(i)])); await api('put', `/api/game-sessions/${s.session.id}/answers`, t, { self }); return api('post', `/api/game-sessions/${s.session.id}/submit`, t) }
    await play(bad.a, () => 'A'); const rb = await play(bad.b, (i) => (i === 1 ? 'B' : 'A'))
    expect(rb.body.result).toMatchObject({ eliminated: true, final_score: 0 })
    expect((await api('get', '/api/xp/balance', bad.a)).body.balance).toBe(0)
    await play(good.a, () => 'B'); const rg = await play(good.b, () => 'B')
    expect(rg.body.result).toMatchObject({ eliminated: false, final_score: 70 })
    expect((await api('get', '/api/xp/balance', good.a)).body.balance).toBe(500)
  })
  it('vendredi : indices privés par rôle, indices et tentatives pilotés par le serveur, ×1,5', async () => {
    clock.set(new Date('2026-12-10T19:30:00Z')); const p = await duo('f'); const day = await dayOf('enquete-en-duo-s1w1')
    const sa = await start(p.a, day), sb = await start(p.b, day)
    const mineA = JSON.stringify(sa.questions[0].mine), mineB = JSON.stringify(sb.questions[0].mine)
    expect(mineA).toContain('Indice 1'); expect(mineA).not.toContain('Indice 4'); expect(mineB).toContain('Indice 4'); expect(mineB).not.toContain('Indice 1')
    expect(JSON.stringify(sa)).not.toMatch(/indice bonus|"key"/i) // « Mireille » est un suspect public, pas la clé
    // triche : le client essaie d'imposer attempts/hints → ignoré
    await api('put', `/api/game-sessions/${sa.session.id}/answers`, p.a, { attempts: 1, hints: 0 })
    expect((await api('post', `/api/game-sessions/${sa.session.id}/hint`, p.a)).body.hintsUsed).toBe(1)
    expect((await api('post', `/api/game-sessions/${sb.session.id}/guess`, p.b, { answer: 'Junior' })).body).toMatchObject({ correct: false, attemptsLeft: 2 })
    expect((await api('post', `/api/game-sessions/${sa.session.id}/guess`, p.a, { answer: 'Mireille' })).body).toMatchObject({ correct: true, attemptsLeft: 1 })
    await api('post', `/api/game-sessions/${sa.session.id}/submit`, p.a)
    const r = await api('post', `/api/game-sessions/${sb.session.id}/submit`, p.b)
    expect(r.body.result.raw_score).toBe(50); expect(r.body.result.final_score).toBe(75) // 1 indice → 50 × 1,5
  })
  it('vendredi, manche B : lecture du partenaire seulement après sa propre réponse, validation mutuelle', async () => {
    const p = await duo('v'); const day = await dayOf('defi-complicite-s1w1')
    const sa = await start(p.a, day), sb = await start(p.b, day)
    expect((await api('get', `/api/game-sessions/${sa.session.id}/partner`, p.a)).status).toBe(403)
    const txt = (s: string) => ({ self: { text: s }, validates: true })
    await api('put', `/api/game-sessions/${sa.session.id}/answers`, p.a, txt('Ce que j’ai remarqué chez toi cette semaine, c’est ta patience immense'))
    await api('put', `/api/game-sessions/${sb.session.id}/answers`, p.b, txt('Ce que j’ai remarqué chez toi cette semaine, c’est ton rire contagieux partout'))
    expect((await api('get', `/api/game-sessions/${sa.session.id}/partner`, p.a)).body.text).toContain('rire')
    await api('post', `/api/game-sessions/${sa.session.id}/submit`, p.a)
    const r = await api('post', `/api/game-sessions/${sb.session.id}/submit`, p.b)
    expect(r.body.result.raw_score).toBe(30); expect(r.body.result.final_score).toBe(45)
  })
})
