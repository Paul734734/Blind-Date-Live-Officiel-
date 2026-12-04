import pg from 'pg'
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto'
import { tx } from './db/pool.js'
import { Clock } from './engine/clock.js'
import { applyModifier, MODIFIERS, scoreDuo, wagerDelta, GameType } from './engine/scoring.js'

export class HttpError extends Error { constructor(public status: number, msg: string) { super(msg) } }
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
export const RULES = { windowHours: 24, topCount: 6, maxWager: 500, codeTtlH: 48, freezeDow: 5, freezeHour: 21, freeDailyXp: 20, sessionDays: 30 }

export function createServices(pool: pg.Pool, clock: Clock) {
  const audit = (c: pg.Pool | pg.PoolClient, actor: number | null, action: string, detail: any = {}) =>
    c.query('INSERT INTO audit_logs(actor_id,action,detail) VALUES($1,$2,$3)', [actor, action, detail])

  // ---------- Auth ----------
  async function register(email: string, password: string, firstName: string, role: 'user' | 'admin' = 'user') {
    const salt = randomBytes(16).toString('hex')
    const hash = `${salt}:${scryptSync(password, salt, 64).toString('hex')}`
    try {
      const r = await pool.query('INSERT INTO users(email,first_name,pw_hash,role) VALUES($1,$2,$3,$4) RETURNING id,email,first_name,role', [email.toLowerCase(), firstName, hash, role])
      return r.rows[0]
    } catch (e: any) { if (e.code === '23505') throw new HttpError(409, 'Email déjà utilisé'); throw e }
  }
  async function login(email: string, password: string) {
    const r = await pool.query('SELECT * FROM users WHERE email=$1', [email.toLowerCase()])
    const u = r.rows[0]; const bad = new HttpError(401, 'Identifiants invalides')
    if (!u) throw bad
    const [salt, h] = u.pw_hash.split(':')
    if (!timingSafeEqual(Buffer.from(h, 'hex'), scryptSync(password, salt, 64))) throw bad
    const token = randomBytes(32).toString('hex')
    await pool.query('INSERT INTO sessions VALUES($1,$2,$3)', [sha(token), u.id, new Date(clock.now().getTime() + RULES.sessionDays * 864e5)])
    return { token, user: { id: u.id, email: u.email, firstName: u.first_name, role: u.role } }
  }
  async function userFromToken(token: string) {
    const r = await pool.query('SELECT u.id,u.email,u.first_name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>$2', [sha(token), clock.now()])
    return r.rows[0] as { id: number; email: string; first_name: string; role: string } | undefined
  }
  const logout = (token: string) => pool.query('DELETE FROM sessions WHERE token_hash=$1', [sha(token)])

  // ---------- Duos ----------
  async function createDuo(userId: number, name: string) {
    const code = randomBytes(4).toString('base64url').replace(/[^A-Za-z0-9]/g, 'X').slice(0, 6).toUpperCase()
    try {
      const r = await pool.query(`INSERT INTO duos(code,name,owner_id,code_expires_at) VALUES($1,$2,$3,$4) RETURNING *`, [code, name, userId, new Date(clock.now().getTime() + RULES.codeTtlH * 36e5)])
      return r.rows[0]
    } catch (e: any) { if (e.code === '23505') throw new HttpError(409, 'Tu as déjà un duo en cours'); throw e }
  }
  async function joinDuo(userId: number, code: string) {
    return tx(pool, async (c) => {
      const d = (await c.query('SELECT * FROM duos WHERE code=$1 FOR UPDATE', [code.toUpperCase()])).rows[0]
      if (!d || d.status !== 'pending') throw new HttpError(404, 'Code invalide')
      if (new Date(d.code_expires_at) < clock.now()) throw new HttpError(410, 'Code expiré')
      if (d.owner_id === userId) throw new HttpError(400, 'Tu ne peux pas rejoindre ton propre duo')
      try { return (await c.query(`UPDATE duos SET partner_id=$1,status='awaiting_confirm' WHERE id=$2 RETURNING *`, [userId, d.id])).rows[0] }
      catch (e: any) { if (e.code === '23505') throw new HttpError(409, 'Tu as déjà un duo en cours'); throw e }
    })
  }
  async function confirmDuo(userId: number, duoId: number) {
    const r = await pool.query(`UPDATE duos SET status='active' WHERE id=$1 AND owner_id=$2 AND status='awaiting_confirm' RETURNING *`, [duoId, userId])
    if (!r.rows[0]) throw new HttpError(409, 'Confirmation impossible')
    return r.rows[0]
  }
  async function myDuo(userId: number) {
    return (await pool.query(`SELECT * FROM duos WHERE (owner_id=$1 OR partner_id=$1) AND status<>'ended'`, [userId])).rows[0]
  }

  // ---------- Jeux & jours de compétition ----------
  async function publishDay(adminId: number, gameId: number, weekId: string, modifier: string, opensAt: Date) {
    if (!MODIFIERS[modifier]) throw new HttpError(400, 'Modificateur inconnu')
    const r = await pool.query('INSERT INTO competition_days(game_id,week_id,modifier,opens_at,closes_at) VALUES($1,$2,$3,$4,$5) RETURNING *',
      [gameId, weekId, modifier, opensAt, new Date(opensAt.getTime() + RULES.windowHours * 36e5)])
    await audit(pool, adminId, 'publish_day', { dayId: r.rows[0].id })
    return r.rows[0]
  }
  const getDay = async (c: pg.Pool | pg.PoolClient, id: number) => {
    const d = (await c.query('SELECT * FROM competition_days WHERE id=$1', [id])).rows[0]
    if (!d) throw new HttpError(404, 'Jeu introuvable'); return d
  }
  const assertOpen = (d: any) => {
    const n = clock.now()
    if (n < new Date(d.opens_at)) throw new HttpError(403, 'Pas encore ouvert')
    if (n >= new Date(d.closes_at)) throw new HttpError(410, 'Fenêtre expirée')
  }
  // Le client ne reçoit jamais answer_key ni la partie « private » (indices) de l'autre partenaire.
  async function questionsFor(c: pg.Pool | pg.PoolClient, gameId: number, withKey: boolean, role?: 'A' | 'B') {
    const r = await c.query('SELECT id,payload,answer_key FROM game_questions WHERE game_id=$1 AND active ORDER BY id', [gameId])
    return r.rows.map((q) => {
      const ak = q.answer_key ?? {}
      if (withKey) return { id: String(q.id), payload: q.payload, key: ak.key, meta: ak.meta ?? q.payload.meta }
      const { private: priv, ...pub } = q.payload
      return { id: String(q.id), payload: pub, ...(role && priv?.[role] ? { mine: priv[role] } : {}) }
    })
  }
  const roleOf = (duo: any, userId: number): 'A' | 'B' => (duo.owner_id === userId ? 'A' : 'B')
  async function startSession(userId: number, dayId: number, wager = 0) {
    const duo = await myDuo(userId)
    if (!duo || duo.status !== 'active') throw new HttpError(403, 'Duo actif requis')
    return tx(pool, async (c) => {
      const day = await getDay(c, dayId); assertOpen(day)
      const existing = (await c.query('SELECT * FROM game_sessions WHERE day_id=$1 AND user_id=$2', [dayId, userId])).rows[0]
      if (existing) return { session: existing, questions: await questionsFor(c, day.game_id, false, roleOf(duo, userId)), resumed: true } // reprise sécurisée
      if (wager) {
        if (day.modifier !== 'double') throw new HttpError(400, 'Mise non autorisée ce jour')
        if (wager < 0 || wager > RULES.maxWager) throw new HttpError(400, 'Mise hors limites')
        const bal = (await c.query('SELECT COALESCE(SUM(delta),0)::int b FROM xp_ledger WHERE duo_id=$1', [duo.id])).rows[0].b
        if (wager > bal) throw new HttpError(400, 'XP insuffisants')
      }
      const s = (await c.query('INSERT INTO game_sessions(day_id,duo_id,user_id,wager,started_at) VALUES($1,$2,$3,$4,$5) RETURNING *', [dayId, duo.id, userId, wager, clock.now()])).rows[0]
      return { session: s, questions: await questionsFor(c, day.game_id, false, roleOf(duo, userId)), resumed: false }
    })
  }
  async function saveAnswers(userId: number, sessionId: number, patch: any) {
    return tx(pool, async (c) => {
      const s = (await c.query('SELECT * FROM game_sessions WHERE id=$1 AND user_id=$2 FOR UPDATE', [sessionId, userId])).rows[0]
      if (!s) throw new HttpError(404, 'Session introuvable')
      if (s.status === 'submitted') throw new HttpError(409, 'Participation déjà validée')
      assertOpen(await getDay(c, s.day_id))
      const merged = { ...s.answers, self: { ...s.answers.self, ...patch.self }, guess: { ...s.answers.guess, ...patch.guess },
        ...(patch.validates !== undefined ? { validates: patch.validates } : {}) } // hints/attempts : gérés par le serveur uniquement
      await c.query('UPDATE game_sessions SET answers=$1 WHERE id=$2', [merged, sessionId])
      return merged
    })
  }
  async function submit(userId: number, sessionId: number) {
    return tx(pool, async (c) => {
      const s = (await c.query('SELECT * FROM game_sessions WHERE id=$1 AND user_id=$2 FOR UPDATE', [sessionId, userId])).rows[0]
      if (!s) throw new HttpError(404, 'Session introuvable')
      if (s.status === 'submitted') throw new HttpError(409, 'Participation déjà validée')
      const day = await getDay(c, s.day_id); assertOpen(day)
      await c.query(`UPDATE game_sessions SET status='submitted',submitted_at=$1 WHERE id=$2`, [clock.now(), sessionId])
      const n = (await c.query(`SELECT count(*)::int n FROM game_sessions WHERE day_id=$1 AND duo_id=$2 AND status='submitted'`, [s.day_id, s.duo_id])).rows[0].n
      if (n === 2) { await computeResult(c, day, s.duo_id); return { state: 'both', result: await resultFor(c, s.day_id, s.duo_id) } }
      return { state: 'one', result: null }
    })
  }

  // ---------- Enquête en duo : indices et tentatives pilotés par le serveur ----------
  async function loadEnigma(c: pg.PoolClient, userId: number, sessionId: number) {
    const s = (await c.query('SELECT * FROM game_sessions WHERE id=$1 AND user_id=$2 FOR UPDATE', [sessionId, userId])).rows[0]
    if (!s) throw new HttpError(404, 'Session introuvable')
    if (s.status === 'submitted') throw new HttpError(409, 'Participation déjà validée')
    const day = await getDay(c, s.day_id); assertOpen(day)
    const game = (await c.query('SELECT * FROM games WHERE id=$1', [day.game_id])).rows[0]
    if (game.type !== 'enigma') throw new HttpError(400, 'Jeu incompatible')
    const q = (await c.query('SELECT payload,answer_key FROM game_questions WHERE game_id=$1 AND active ORDER BY id LIMIT 1', [game.id])).rows[0]
    const sess = (await c.query('SELECT id,answers FROM game_sessions WHERE day_id=$1 AND duo_id=$2 FOR UPDATE', [s.day_id, s.duo_id])).rows
    return { s, q, sess, max: (field: string) => Math.max(0, ...sess.map((x: any) => x.answers[field] ?? 0)) }
  }
  async function requestHint(userId: number, sessionId: number) {
    return tx(pool, async (c) => {
      const { s, q, max } = await loadEnigma(c, userId, sessionId)
      const hints: string[] = q.payload.private?.hints ?? [], n = max('hints')
      if (n >= hints.length) throw new HttpError(409, 'Plus d’indice disponible')
      await c.query('UPDATE game_sessions SET answers=$1 WHERE id=$2', [{ ...s.answers, hints: n + 1 }, s.id])
      return { hints: hints.slice(0, n + 1), hintsUsed: n + 1 }
    })
  }
  async function guessEnigma(userId: number, sessionId: number, answer: string) {
    return tx(pool, async (c) => {
      const { s, q, max } = await loadEnigma(c, userId, sessionId)
      const maxAttempts = q.answer_key?.meta?.maxAttempts ?? 3, used = max('attempts')
      if (used >= maxAttempts) throw new HttpError(409, 'Plus de tentative')
      const correct = String(answer).trim().toLowerCase() === String(q.answer_key?.key).trim().toLowerCase()
      const next = { ...s.answers, attempts: used + 1, ...(correct ? { self: { ...s.answers.self, answer } } : {}) }
      await c.query('UPDATE game_sessions SET answers=$1 WHERE id=$2', [next, s.id])
      return { correct, attemptsLeft: maxAttempts - (used + 1) }
    })
  }
  // Le partenaire ne voit la soumission de l'autre qu'après avoir enregistré la sienne (jeux à validation).
  async function partnerSubmission(userId: number, sessionId: number) {
    const s = (await pool.query('SELECT * FROM game_sessions WHERE id=$1 AND user_id=$2', [sessionId, userId])).rows[0]
    if (!s) throw new HttpError(404, 'Session introuvable')
    const mine = s.answers.self?.text ?? s.answers.self?.done
    if (!mine) throw new HttpError(403, 'Enregistre d’abord ta propre réponse')
    const o = (await pool.query('SELECT answers FROM game_sessions WHERE day_id=$1 AND duo_id=$2 AND user_id<>$3', [s.day_id, s.duo_id, userId])).rows[0]
    return o ? { text: o.answers.self?.text ?? null, done: o.answers.self?.done ?? null } : null
  }
  async function computeResult(c: pg.PoolClient, day: any, duoId: number) {
    const game = (await c.query('SELECT * FROM games WHERE id=$1', [day.game_id])).rows[0]
    const ss = (await c.query(`SELECT * FROM game_sessions WHERE day_id=$1 AND duo_id=$2 ORDER BY user_id`, [day.id, duoId])).rows
    const submitted = ss.filter((x) => x.status === 'submitted')
    const state = submitted.length === 2 ? 'both' : submitted.length === 1 ? 'one' : 'none'
    const cfg = game.config
    let ds = { a: 0, b: 0, bonus: 0, raw: 0, errors: 0, detail: {} as any }
    if (state === 'both') {
      const qs = game.type === 'decathlon' ? [] : await questionsFor(c, game.id, true)
      ds = scoreDuo(game.type as GameType, cfg, qs, submitted[0].answers, submitted[1].answers)
    }
    const m = applyModifier(ds, MODIFIERS[day.modifier], state, cfg.incompletePolicy ?? 'no_score')
    await c.query(`INSERT INTO duo_results(day_id,duo_id,status,raw_score,final_score,eliminated,detail,computed_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (day_id,duo_id) DO NOTHING`,
      [day.id, duoId, m.status, m.raw, m.final, m.eliminated, { a: ds.a, b: ds.b, bonus: ds.bonus, errors: ds.errors }, clock.now()])
    if (m.bonusXp) await xp(c, duoId, m.bonusXp, 'sudden_death_bonus', `sd:${day.id}:${duoId}`)
    const wager = ss.reduce((mx, x) => Math.max(mx, x.wager), 0)
    if (day.modifier === 'double' && wager > 0 && m.status === 'computed') await xp(c, duoId, wagerDelta(wager, m.final > 0), 'wager', `wager:${day.id}:${duoId}`)
  }
  async function xp(c: pg.Pool | pg.PoolClient, duoId: number, delta: number, reason: string, key: string) {
    const r = await c.query('INSERT INTO xp_ledger(duo_id,delta,reason,idem_key) VALUES($1,$2,$3,$4) ON CONFLICT (idem_key) DO NOTHING', [duoId, delta, reason, key])
    return r.rowCount === 1
  }
  const resultFor = async (c: pg.Pool | pg.PoolClient, dayId: number, duoId: number) => (await c.query('SELECT * FROM duo_results WHERE day_id=$1 AND duo_id=$2', [dayId, duoId])).rows[0]
  // Règle de fin de fenêtre : règle les duos restés incomplets (politique configurable).
  async function settleDay(dayId: number) {
    return tx(pool, async (c) => {
      const day = await getDay(c, dayId)
      if (clock.now() < new Date(day.closes_at)) throw new HttpError(409, 'Fenêtre encore ouverte')
      const duos = (await c.query('SELECT DISTINCT duo_id FROM game_sessions WHERE day_id=$1', [dayId])).rows
      for (const d of duos) await computeResult(c, day, d.duo_id)
      return duos.length
    })
  }
  const xpBalance = async (duoId: number) => (await pool.query('SELECT COALESCE(SUM(delta),0)::int b FROM xp_ledger WHERE duo_id=$1', [duoId])).rows[0].b as number
  // Défi gratuit : XP globaux uniquement, 1/jour/duo, aucun effet sur duo_results.
  async function freeDaily(userId: number) {
    const duo = await myDuo(userId); if (!duo || duo.status !== 'active') throw new HttpError(403, 'Duo actif requis')
    const day = clock.now().toISOString().slice(0, 10)
    const ok = await xp(pool, duo.id, RULES.freeDailyXp, 'free_daily', `free:${duo.id}:${day}`)
    if (!ok) throw new HttpError(409, 'Défi du jour déjà joué')
    return { xp: RULES.freeDailyXp }
  }

  // ---------- Classements & gel ----------
  async function coupleRanking(weekId: string) {
    const frozen = (await pool.query('SELECT snapshot FROM weekly_freezes WHERE week_id=$1', [weekId])).rows[0]
    if (frozen) return { frozen: true, rows: frozen.snapshot as any[] }
    const r = await pool.query(`SELECT r.duo_id, d.name, SUM(r.final_score)::int score FROM duo_results r JOIN competition_days cd ON cd.id=r.day_id JOIN duos d ON d.id=r.duo_id
      WHERE cd.week_id=$1 AND r.status='computed' GROUP BY r.duo_id,d.name ORDER BY score DESC, MIN(r.computed_at), r.duo_id`, [weekId])
    const sixth = r.rows[RULES.topCount - 1]?.score
    return { frozen: false, rows: r.rows.map((x, i) => ({ rank: i + 1, duoId: x.duo_id, name: x.name, score: x.score, gapToSixth: sixth === undefined ? null : Math.max(0, sixth - x.score) })) }
  }
  async function individualRanking(weekId: string) {
    const r = await pool.query(`SELECT u.id user_id, u.first_name, SUM((r.detail->>CASE WHEN u.id=(SELECT MIN(user_id) FROM game_sessions g WHERE g.day_id=r.day_id AND g.duo_id=r.duo_id) THEN 'a' ELSE 'b' END)::int)::int points
      FROM duo_results r JOIN competition_days cd ON cd.id=r.day_id JOIN game_sessions gs ON gs.day_id=r.day_id AND gs.duo_id=r.duo_id JOIN users u ON u.id=gs.user_id
      WHERE cd.week_id=$1 AND r.status='computed' GROUP BY u.id,u.first_name ORDER BY points DESC`, [weekId])
    return r.rows.map((x, i) => ({ rank: i + 1, userId: x.user_id, firstName: x.first_name, points: x.points }))
  }
  // Gel : possible seulement à partir du vendredi 21h (UTC par défaut ; fuseau Cameroun = UTC+1, configurable).
  async function freezeWeek(weekId: string, freezeAt: Date, actorId: number | null = null) {
    if (clock.now() < freezeAt) throw new HttpError(409, 'Gel pas encore possible')
    return tx(pool, async (c) => {
      if ((await c.query('SELECT 1 FROM weekly_freezes WHERE week_id=$1 FOR UPDATE', [weekId])).rowCount) throw new HttpError(409, 'Semaine déjà gelée')
      await c.query(`LOCK TABLE weekly_freezes IN SHARE ROW EXCLUSIVE MODE`)
      const { rows } = await (async () => { const r = await c.query(`SELECT r.duo_id, d.name, SUM(r.final_score)::int score FROM duo_results r JOIN competition_days cd ON cd.id=r.day_id JOIN duos d ON d.id=r.duo_id WHERE cd.week_id=$1 AND r.status='computed' GROUP BY r.duo_id,d.name ORDER BY score DESC, MIN(r.computed_at), r.duo_id`, [weekId]); return r })()
      const sixth = rows[RULES.topCount - 1]?.score
      const snap = rows.map((x, i) => ({ rank: i + 1, duoId: x.duo_id, name: x.name, score: x.score, gapToSixth: sixth === undefined ? null : Math.max(0, sixth - x.score) }))
      await c.query('INSERT INTO weekly_freezes VALUES($1,$2,$3)', [weekId, clock.now(), JSON.stringify(snap)])
      for (const s of snap.slice(0, RULES.topCount)) await c.query('INSERT INTO qualifications(week_id,duo_id,rank) VALUES($1,$2,$3)', [weekId, s.duoId, s.rank])
      await audit(c, actorId, 'freeze_week', { weekId })
      return snap
    })
  }
  // Correction admin : seule voie de modification d'un résultat, toujours journalisée.
  async function adminCorrect(adminId: number, dayId: number, duoId: number, newScore: number, reason: string) {
    return tx(pool, async (c) => {
      const old = await resultFor(c, dayId, duoId); if (!old) throw new HttpError(404, 'Résultat introuvable')
      await c.query('UPDATE duo_results SET final_score=$1 WHERE day_id=$2 AND duo_id=$3', [newScore, dayId, duoId])
      await audit(c, adminId, 'correct_result', { dayId, duoId, old: old.final_score, new: newScore, reason })
    })
  }
  async function weekIsFrozen(dayId: number) {
    const d = await getDay(pool, dayId)
    return !!(await pool.query('SELECT 1 FROM weekly_freezes WHERE week_id=$1', [d.week_id])).rowCount
  }
  return { requestHint, guessEnigma, partnerSubmission, register, login, userFromToken, logout, createDuo, joinDuo, confirmDuo, myDuo, publishDay, startSession, saveAnswers, submit, settleDay, xpBalance, freeDaily,
    coupleRanking, individualRanking, freezeWeek, adminCorrect, weekIsFrozen, resultFor: (dayId: number, duoId: number) => resultFor(pool, dayId, duoId), audit: (a: number | null, act: string, d?: any) => audit(pool, a, act, d), xp: (duoId: number, delta: number, reason: string, key: string) => xp(pool, duoId, delta, reason, key) }
}
export type Services = ReturnType<typeof createServices>
