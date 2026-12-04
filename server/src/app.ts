import express, { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { HttpError, Services } from './services.js'

declare global { namespace Express { interface Request { user?: { id: number; role: string; first_name: string } } } }
const attempts = new Map<string, { n: number; t: number }>()
const limit = (max: number, windowMs: number) => (req: Request, _r: Response, next: NextFunction) => {
  const k = req.ip + req.path, now = Date.now(), e = attempts.get(k)
  if (!e || now - e.t > windowMs) attempts.set(k, { n: 1, t: now }); else if (++e.n > max) return next(new HttpError(429, 'Trop de tentatives'))
  next()
}
export function buildApp(s: Services) {
  const app = express(); app.use(express.json({ limit: '100kb' }))
  const h = (fn: (req: Request, res: Response) => Promise<any>) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next)
  const authed = (req: Request, _res: Response, next: NextFunction) => {
    const t = req.headers.authorization?.replace('Bearer ', '')
    ;(t ? s.userFromToken(t) : Promise.resolve(undefined)).then((u) => {
      if (!u) return next(new HttpError(401, 'Non authentifié'))
      req.user = u; next()
    }).catch(next)
  }
  const admin = [authed, (req: Request, _r: Response, next: NextFunction) => next(req.user?.role === 'admin' ? undefined : new HttpError(403, 'Interdit'))]
  const body = <T extends z.ZodTypeAny>(sch: T, req: Request): z.infer<T> => { const r = sch.safeParse(req.body); if (!r.success) throw new HttpError(400, r.error.issues[0].message); return r.data }
  const id = (req: Request, k = 'id') => { const n = Number(req.params[k]); if (!Number.isInteger(n)) throw new HttpError(400, 'Identifiant invalide'); return n }

  app.post('/api/auth/register', limit(20, 60_000), h(async (req, res) => {
    const b = body(z.object({ email: z.string().email(), password: z.string().min(8), firstName: z.string().min(1).max(40) }), req)
    res.status(201).json(await s.register(b.email, b.password, b.firstName)) }))
  app.post('/api/auth/login', limit(10, 60_000), h(async (req, res) => {
    const b = body(z.object({ email: z.string(), password: z.string() }), req); res.json(await s.login(b.email, b.password)) }))
  app.post('/api/auth/logout', authed, h(async (req, res) => { await s.logout(req.headers.authorization!.replace('Bearer ', '')); res.status(204).end() }))

  app.post('/api/couples', authed, h(async (req, res) => { const b = body(z.object({ name: z.string().min(1).max(60) }), req); res.status(201).json(await s.createDuo(req.user!.id, b.name)) }))
  app.get('/api/couples/me', authed, h(async (req, res) => res.json((await s.myDuo(req.user!.id)) ?? null)))
  app.post('/api/invitations/join', authed, h(async (req, res) => { const b = body(z.object({ code: z.string().length(6) }), req); res.json(await s.joinDuo(req.user!.id, b.code)) }))
  app.post('/api/couples/:id/confirm', authed, h(async (req, res) => res.json(await s.confirmDuo(req.user!.id, id(req)))))

  app.post('/api/game-sessions', authed, h(async (req, res) => { const b = body(z.object({ dayId: z.number().int(), wager: z.number().int().min(0).optional() }), req); res.status(201).json(await s.startSession(req.user!.id, b.dayId, b.wager ?? 0)) }))
  app.put('/api/game-sessions/:id/answers', authed, h(async (req, res) => {
    const b = body(z.object({ self: z.record(z.string(), z.any()).optional(), guess: z.record(z.string(), z.any()).optional(), validates: z.boolean().optional() }), req)
    await s.saveAnswers(req.user!.id, id(req), b); res.status(204).end() }))
  app.post('/api/game-sessions/:id/hint', authed, h(async (req, res) => res.json(await s.requestHint(req.user!.id, id(req)))))
  app.post('/api/game-sessions/:id/guess', authed, h(async (req, res) => { const b = body(z.object({ answer: z.string().min(1).max(80) }), req); res.json(await s.guessEnigma(req.user!.id, id(req), b.answer)) }))
  app.get('/api/game-sessions/:id/partner', authed, h(async (req, res) => res.json(await s.partnerSubmission(req.user!.id, id(req)))))
  app.post('/api/game-sessions/:id/submit', authed, h(async (req, res) => res.json(await s.submit(req.user!.id, id(req)))))
  app.get('/api/results/:dayId', authed, h(async (req, res) => { const d = await s.myDuo(req.user!.id); res.json(d ? (await s.resultFor(id(req, 'dayId'), d.id)) ?? null : null) }))

  app.get('/api/rankings/couples/:weekId', authed, h(async (req, res) => res.json(await s.coupleRanking(String(req.params.weekId)))))
  app.get('/api/rankings/individual/:weekId', authed, h(async (req, res) => res.json(await s.individualRanking(String(req.params.weekId)))))
  app.post('/api/xp/free-daily', authed, h(async (req, res) => res.json(await s.freeDaily(req.user!.id))))
  app.get('/api/xp/balance', authed, h(async (req, res) => { const d = await s.myDuo(req.user!.id); res.json({ balance: d ? await s.xpBalance(d.id) : 0 }) }))

  app.post('/api/admin/days', ...admin, h(async (req, res) => { const b = body(z.object({ gameId: z.number().int(), weekId: z.string(), modifier: z.string(), opensAt: z.string().datetime() }), req)
    res.status(201).json(await s.publishDay(req.user!.id, b.gameId, b.weekId, b.modifier, new Date(b.opensAt))) }))
  app.post('/api/admin/days/:id/settle', ...admin, h(async (req, res) => res.json({ settled: await s.settleDay(id(req)) })))
  app.post('/api/admin/results/:dayId/:duoId/correct', ...admin, h(async (req, res) => { const b = body(z.object({ score: z.number().int().min(0), reason: z.string().min(3) }), req)
    await s.adminCorrect(req.user!.id, id(req, 'dayId'), id(req, 'duoId'), b.score, b.reason); res.status(204).end() }))

  app.use((e: any, _req: Request, res: Response, _n: NextFunction) => {
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.message })
    console.error(e); res.status(500).json({ error: 'Erreur serveur' })
  })
  return app
}
