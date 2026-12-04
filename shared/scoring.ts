// Moteur de notation pur (sans I/O). Le serveur est seul juge du score.
export type GameType = 'mirror' | 'dilemma' | 'blindtest' | 'taboo' | 'budget' | 'emoji' | 'bluff' | 'reverse' | 'enigma' | 'decathlon' | 'validated_task' | 'daily_fact' | 'truefalse'
export interface Question { id: string; key?: any; meta?: any }
export interface Answers { self?: Record<string, any>; guess?: Record<string, any>; hints?: number; attempts?: number; validates?: boolean }
export interface GameConfig {
  points?: Record<string, number>
  maxScore?: number
  incompletePolicy?: 'no_score' | 'partial'
  minWords?: number
  parts?: { type: GameType; config?: GameConfig; questions: Question[] }[]
}
export interface Modifier { name: string; multiplier?: number; suddenDeath?: boolean; suddenDeathBonusXp?: number }
export interface DuoScore { a: number; b: number; bonus: number; raw: number; errors: number; detail: Record<string, any> }

const P = (c: GameConfig, k: string, d: number) => c.points?.[k] ?? d
const clamp = (n: number, c: GameConfig, d: number) => Math.min(n, c.maxScore ?? d)
const streakBonus = (flags: boolean[], cap: number, step: number) => {
  let best = 0, cur = 0
  for (const f of flags) { cur = f ? cur + 1 : 0; best = Math.max(best, cur) }
  return Math.min(cap, Math.max(0, best - 1) * step)
}

export function scoreDuo(type: GameType, cfg: GameConfig, qs: Question[], A: Answers, B: Answers): DuoScore {
  switch (type) {
    case 'mirror': case 'reverse': {
      const pts = P(cfg, 'prediction', 50)
      const fa = qs.map((q) => B.guess?.[q.id] !== undefined && B.guess[q.id] === A.self?.[q.id]) // B devine A
      const fb = qs.map((q) => A.guess?.[q.id] !== undefined && A.guess[q.id] === B.self?.[q.id])
      const a = fa.filter(Boolean).length * pts, b = fb.filter(Boolean).length * pts
      const bonus = streakBonus(fa, P(cfg, 'streakCap', 25), 10) + streakBonus(fb, P(cfg, 'streakCap', 25), 10)
      const raw = clamp(a + b + bonus, cfg, 150)
      return { a, b, bonus, raw, errors: fa.length + fb.length - fa.filter(Boolean).length - fb.filter(Boolean).length, detail: {} }
    }
    case 'dilemma': {
      const pts = P(cfg, 'match', 100)
      const m = qs.map((q) => A.self?.[q.id] !== undefined && A.self[q.id] === B.self?.[q.id])
      const base = m.filter(Boolean).length * pts
      const bonus = streakBonus(m, P(cfg, 'streakCap', 50), P(cfg, 'streakStep', 25)) + (m.length > 0 && m.every(Boolean) ? P(cfg, 'allBonus', 0) : 0)
      return { a: 0, b: 0, bonus, raw: clamp(base + bonus, cfg, 1e9), errors: m.filter((x) => !x).length, detail: { matches: m } }
    }
    case 'blindtest': case 'taboo': case 'emoji': {
      const pts = P(cfg, 'correct', type === 'blindtest' ? 50 : 100), bon = P(cfg, 'bothBonus', 50)
      const ok = (X: Answers, q: Question) => {
        const v = X.self?.[q.id]; if (v === undefined) return false
        const accepted: any[] = Array.isArray(q.key) ? q.key : [q.key]
        return accepted.map((s) => String(s).trim().toLowerCase()).includes(String(v).trim().toLowerCase())
      }
      let a = 0, b = 0, bonus = 0, errors = 0
      for (const q of qs) { const x = ok(A, q), y = ok(B, q); if (x) a += pts; else errors++; if (y) b += pts; else errors++; if (x && y) bonus += bon }
      return { a, b, bonus, raw: clamp(a + b + bonus, cfg, 150 * qs.length), errors, detail: {} }
    }
    case 'budget': {
      const inR = P(cfg, 'inRange', 100), close = P(cfg, 'close', 25), match = P(cfg, 'bothMatch', 25)
      let a = 0, b = 0, bonus = 0, errors = 0
      for (const q of qs) {
        const { min, max, target, closePct = 0.05 } = q.meta as any
        const sc = (v: any) => { if (typeof v !== 'number') { errors++; return 0 } if (v < min || v > max) { errors++; return 0 }
          return inR + (target !== undefined && Math.abs(v - target) <= target * closePct ? close : 0) }
        const va = A.self?.[q.id], vb = B.self?.[q.id]
        a += sc(va); b += sc(vb)
        if (typeof va === 'number' && typeof vb === 'number' && va >= min && va <= max && vb >= min && vb <= max) bonus += match
      }
      return { a, b, bonus, raw: clamp(a + b + bonus, cfg, 150 * qs.length), errors, detail: {} }
    }
    case 'bluff': {
      const pts = P(cfg, 'detect', 75), bon = P(cfg, 'bothBonus', 50)
      // key = vérité secrète (true/false) ; chaque joueur répond sur l'anecdote de l'autre via guess
      const okA = qs.map((q) => A.guess?.[q.id] !== undefined && A.guess[q.id] === q.key?.[1]) // A juge anecdote de B
      const okB = qs.map((q) => B.guess?.[q.id] !== undefined && B.guess[q.id] === q.key?.[0])
      const a = okA.filter(Boolean).length * pts, b = okB.filter(Boolean).length * pts
      const both = okA.some(Boolean) && okB.some(Boolean) && okA.every(Boolean) && okB.every(Boolean) ? bon : 0
      return { a, b, bonus: both, raw: clamp(a + b + both, cfg, 200), errors: okA.length + okB.length - okA.filter(Boolean).length - okB.filter(Boolean).length, detail: {} }
    }
    case 'enigma': {
      const q = qs[0]; const final = A.self?.answer ?? B.self?.answer
      const solved = final !== undefined && String(final).trim().toLowerCase() === String(q.key).trim().toLowerCase()
      const hints = Math.max(A.hints ?? 0, B.hints ?? 0), maxTries = q.meta?.maxAttempts ?? 3
      const tries = Math.max(A.attempts ?? 1, B.attempts ?? 1)
      const raw = solved && tries <= maxTries ? (hints === 0 ? P(cfg, 'noHint', 200) : hints === 1 ? P(cfg, 'oneHint', 150) : P(cfg, 'manyHints', 100)) : 0
      return { a: 0, b: 0, bonus: 0, raw, errors: raw ? 0 : 1, detail: { solved, hints } }
    }
    case 'daily_fact': {
      const q = qs[0], ok = (X: Answers) => X.self?.[q.id] !== undefined && X.self[q.id] === q.key
      const n = (ok(A) ? 1 : 0) + (ok(B) ? 1 : 0)
      const raw = n === 2 ? P(cfg, 'both', 30) : n === 1 ? P(cfg, 'one', 15) : 0
      return { a: 0, b: 0, bonus: 0, raw, errors: 2 - n, detail: {} }
    }
    case 'truefalse': {
      const max = cfg.maxScore ?? 30
      const c = (X: Answers) => qs.filter((q) => X.self?.[q.id] !== undefined && X.self[q.id] === q.key).length
      const ca = c(A), cb = c(B), tot = 2 * qs.length
      return { a: Math.round((max * ca) / tot), b: Math.round((max * cb) / tot), bonus: 0, raw: Math.round((max * (ca + cb)) / tot), errors: tot - ca - cb, detail: {} }
    }
    case 'validated_task': {
      // Un partenaire marque s'il a rempli sa tâche ET que l'autre l'a validée. Copier-coller = 0.
      const per = P(cfg, 'perPartner', 15), min = cfg.minWords ?? 0
      const words = (t: any) => (typeof t === 'string' ? t.trim().split(/\s+/).filter(Boolean).length : 0)
      const norm = (t: any) => String(t ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
      const done = (X: Answers, Y: Answers) => {
        const filled = min > 0 ? words(X.self?.text) >= min && norm(X.self?.text) !== norm(Y.self?.text) : X.self?.done === true
        return filled && (Y as any).validates === true
      }
      const a = done(A, B) ? per : 0, b = done(B, A) ? per : 0
      return { a, b, bonus: 0, raw: clamp(a + b, cfg, 30), errors: (a ? 0 : 1) + (b ? 0 : 1), detail: {} }
    }
    case 'decathlon': {
      let a = 0, b = 0, bonus = 0, raw = 0, errors = 0
      for (const part of cfg.parts ?? []) { const s = scoreDuo(part.type, part.config ?? {}, part.questions, A, B); a += s.a; b += s.b; bonus += s.bonus; raw += s.raw; errors += s.errors }
      raw = clamp(raw + P(cfg, 'globalBonus', 0), cfg, 300)
      return { a, b, bonus, raw, errors, detail: {} }
    }
  }
}

export type ParticipationState = 'none' | 'one' | 'both'
export function applyModifier(s: DuoScore, m: Modifier, state: ParticipationState, policy: 'no_score' | 'partial' = 'no_score') {
  if (state !== 'both' && policy === 'no_score') return { status: state === 'none' ? 'no_participation' : 'incomplete', raw: 0, final: 0, eliminated: false, bonusXp: 0 }
  const eliminated = !!m.suddenDeath && s.errors > 0
  const mult = m.multiplier ?? 1
  return { status: 'computed', raw: s.raw, final: eliminated ? 0 : Math.round(s.raw * mult), eliminated, bonusXp: m.suddenDeath && !eliminated ? (m.suddenDeathBonusXp ?? 500) : 0 }
}
export const MODIFIERS: Record<string, Modifier> = {
  classic: { name: 'Manche classique' }, reversed: { name: 'Mode inversé' }, double: { name: 'Quitte ou double' },
  sudden: { name: 'Mort subite', suddenDeath: true, suddenDeathBonusXp: 500 }, ultimate: { name: 'Qualification ultime', multiplier: 1.5 }
}
// Pari XP (mercredi) : gain = mise si le duo réussit (score > seuil), perte sinon. Jamais mélangé aux points de compétition.
export const wagerDelta = (wager: number, success: boolean) => (success ? wager : -wager)
