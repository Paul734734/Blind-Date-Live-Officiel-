import { DB } from '../types'
import { RULES } from '../config/rules'
import { duoLabel, memberName } from './duoService'
import { write } from './db'

const iso = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function weekCloseAfter(t: number) {
  const d = new Date(t)
  d.setHours(RULES.weekCloseHour, 0, 0, 0)
  d.setDate(d.getDate() + ((RULES.weekCloseDay - d.getDay() + 7) % 7))
  if (d.getTime() <= t) d.setDate(d.getDate() + 7)
  return d.getTime()
}
export const weekIdAt = (t: number) => iso(weekCloseAfter(t))

const DEMO = [
  { id: 'demo1', name: 'Aïcha & Brice', a: 'Aïcha', b: 'Brice', sa: 900, sb: 800 },
  { id: 'demo2', name: 'Carine & Joël', a: 'Carine', b: 'Joël', sa: 800, sb: 700 },
  { id: 'demo3', name: 'Nadège & Franck', a: 'Nadège', b: 'Franck', sa: 700, sb: 680 },
  { id: 'demo4', name: 'Estelle & Hervé', a: 'Estelle', b: 'Hervé', sa: 700, sb: 540 },
  { id: 'demo5', name: 'Sandra & Rodrigue', a: 'Sandra', b: 'Rodrigue', sa: 600, sb: 500 },
  { id: 'demo6', name: 'Laure & Cédric', a: 'Laure', b: 'Cédric', sa: 500, sb: 480 },
  { id: 'demo7', name: 'Flore & Armand', a: 'Flore', b: 'Armand', sa: 420, sb: 400 },
  { id: 'demo8', name: 'Mireille & Steve', a: 'Mireille', b: 'Steve', sa: 380, sb: 320 }
]

export type Row = { id: string; name: string; score: number; demo: boolean; duoId?: string }

export function rank(d: DB, weekId: string, includeDemo = true) {
  const att = d.attempts.filter((a) => a.status === 'done' && a.finishedAt && weekIdAt(a.finishedAt) === weekId)
  const indiv: Row[] = []
  const per: Record<string, Record<string, number>> = {}
  for (const a of att) {
    per[a.duoId] ??= {}
    per[a.duoId][a.userId] = (per[a.duoId][a.userId] ?? 0) + a.score
  }
  for (const a of att) {
    const ex = indiv.find((r) => r.id === a.userId)
    if (ex) ex.score += a.score
    else indiv.push({ id: a.userId, name: memberName(d, a.userId), score: a.score, demo: false, duoId: a.duoId })
  }
  const duos: Row[] = Object.entries(per).map(([duoId, m]) => {
    const duo = d.duos.find((x) => x.id === duoId)
    return { id: duoId, duoId, name: duo ? duoLabel(d, duo) : 'Duo', score: RULES.duoScore(Object.values(m)), demo: false }
  })
  if (includeDemo) {
    for (const b of DEMO) {
      duos.push({ id: b.id, name: b.name, score: RULES.duoScore([b.sa, b.sb]), demo: true })
      indiv.push({ id: `${b.id}a`, name: b.a, score: b.sa, demo: true }, { id: `${b.id}b`, name: b.b, score: b.sb, demo: true })
    }
  }
  const sort = (r: Row[]) => r.sort((x, y) => y.score - x.score)
  return { individuals: sort(indiv), duos: sort(duos) }
}

export function gapToTop(duos: Row[], duoId: string | undefined) {
  const i = duos.findIndex((r) => r.duoId === duoId)
  const sixth = duos[RULES.topCount - 1]?.score ?? 0
  if (i === -1) return { pos: 0, gap: sixth + 1 }
  return { pos: i + 1, gap: i < RULES.topCount ? 0 : sixth - duos[i].score + 1 }
}

export function finalizePast(d: DB, now: number) {
  const cur = weekIdAt(now)
  const weeks = new Set(d.attempts.filter((a) => a.finishedAt).map((a) => weekIdAt(a.finishedAt as number)))
  const todo = [...weeks].filter((w) => w < cur && !d.history.some((h) => h.weekId === w))
  if (!todo.length) return
  write((db) => {
    for (const w of todo) {
      const { duos } = rank(db, w, false)
      const top = duos.slice(0, RULES.topCount).map((r) => ({ duoId: r.id, name: r.name, score: r.score }))
      db.history.push({ weekId: w, closedAt: Date.parse(`${w}T${String(RULES.weekCloseHour).padStart(2, '0')}:00:00`), top })
      for (const t of top) { const duo = db.duos.find((x) => x.id === t.duoId); if (duo && duo.status === 'active') duo.status = 'qualified' }
    }
  })
}
