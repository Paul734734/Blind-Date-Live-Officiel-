import weekJson from '../../content/season1/week01.json'
import { Answers, GameConfig, GameType, MODIFIERS, applyModifier, scoreDuo } from '../../shared/scoring'

export type Role = 'A' | 'B'
export interface Q { id: string; payload: any; key?: any; meta?: any }
export interface RoundDef { day: string; letter: 'A' | 'B'; maxPoints: number; mechanic: string; type: GameType; name: string; config: GameConfig; modifier: string; qs: Q[] }
export interface Summary { raw: number; final: number; max: number; eliminated: boolean }

const week = weekJson as any
export const DAY_KEYS: { key: string; label: string; modifier: string }[] = week.days.map((d: any) => ({ key: d.day, label: d.label, modifier: d.modifier }))
export const WEEK1 = { theme: week.theme as string, tagline: week.tagline as string }

/** Les deux manches d’un jour. La manche B ne reçoit que le multiplicateur ultime (comme côté serveur). */
export function roundsOf(dayKey: string): RoundDef[] {
  const d = week.days.find((x: any) => x.day === dayKey)
  return d.rounds.map((r: any): RoundDef => ({
    day: dayKey, letter: r.round, maxPoints: r.maxPoints, mechanic: r.game.mechanic, type: r.game.type, name: r.game.name, config: r.game.config,
    modifier: r.round === 'A' ? d.modifier : d.modifier === 'ultimate' ? 'ultimate' : 'classic',
    qs: r.questions.map((q: any, i: number): Q => ({ id: `q${i}`, payload: q.payload, key: q.key, meta: q.meta }))
  }))
}

export function scoreRound(r: RoundDef, A: Answers, B: Answers) {
  const base = scoreDuo(r.type, r.config, r.qs.map((q) => ({ id: q.id, key: q.key, meta: q.meta })), A, B)
  const m = applyModifier(base, MODIFIERS[r.modifier], 'both')
  return { ...base, ...m, multiplier: MODIFIERS[r.modifier].multiplier ?? 1 }
}

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
const SAMPLE = 'Je me souviens surtout de ta façon de rire quand tu es gêné et de nos longues discussions du soir sur le balcon'
/** Réponses du partenaire quand il est simulé par l’ordinateur. */
export function simulate(r: RoundDef): Answers {
  const self: Record<string, any> = {}, guess: Record<string, any> = {}
  for (const q of r.qs) {
    const opts: { id: string }[] = q.payload.options ?? []
    if (r.type === 'budget') self[q.id] = Math.round(q.meta.min * 0.9 + Math.random() * (q.meta.max * 1.1 - q.meta.min * 0.9))
    else if (opts.length) { self[q.id] = pick(opts).id; guess[q.id] = pick(opts).id }
  }
  if (r.type === 'validated_task') {
    const min = r.config.minWords ?? 0
    return { self: min > 0 ? { text: SAMPLE.split(' ').slice(0, min + 4).join(' ') } : { done: true }, validates: true }
  }
  return { self, guess }
}
export const wheelIndex = (dayKey: string, n: number) => Array.from(dayKey).reduce((a, c) => a + c.charCodeAt(0), 0) % n

const KEY = 'bdl_test_results'
export const loadResults = (): Record<string, Summary> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }
export const saveResult = (day: string, letter: string, s: Summary) => { try { localStorage.setItem(KEY, JSON.stringify({ ...loadResults(), [`${day}:${letter}`]: s })) } catch { /* stockage indisponible */ } }
export const resetResults = () => { try { localStorage.removeItem(KEY) } catch { /* ignore */ } }
