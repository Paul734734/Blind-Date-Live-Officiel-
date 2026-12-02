import { Attempt } from '../types'
import { RULES } from '../config/rules'
import { BANK } from '../data/questions'
import { read, uid, write } from './db'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function windowAt(now: number) {
  const d = new Date(now)
  d.setHours(RULES.dailyOpenHour, 0, 0, 0)
  if (d.getTime() > now) d.setDate(d.getDate() - 1)
  const start = d.getTime()
  return { id: iso(d), start, end: start + RULES.windowHours * 3600000 }
}

export function nextOpening(now: number) {
  return windowAt(now).start + 24 * 3600000
}

export function dailyQuestions(windowId: string) {
  let seed = 0
  for (const c of windowId) seed = (seed * 31 + c.charCodeAt(0)) >>> 0
  const idx = BANK.map((_, i) => i)
  for (let i = idx.length - 1; i > 0; i--) { seed = (seed * 1664525 + 1013904223) >>> 0; const j = seed % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]] }
  return idx.slice(0, RULES.questionsPerGame).map((i) => BANK[i])
}

export const attemptOf = (userId: string, windowId: string) => read().attempts.find((a) => a.userId === userId && a.windowId === windowId)

export function startAttempt(userId: string, duoId: string) {
  const w = windowAt(Date.now())
  if (attemptOf(userId, w.id)) throw new Error('Tu as déjà joué le défi du jour.')
  const a: Attempt = { id: uid(), userId, duoId, windowId: w.id, status: 'in_progress', answers: Array(RULES.questionsPerGame).fill(null), idx: 0, startedAt: Date.now(), finishedAt: null, score: 0, correct: 0 }
  write((d) => { d.attempts.push(a) })
}

export function answer(attemptId: string, choice: number) {
  if (Date.now() >= windowAt(Date.now()).end) throw new Error('Le temps est écoulé pour ce défi.')
  write((d) => {
    const a = d.attempts.find((x) => x.id === attemptId)
    if (a && a.status === 'in_progress') { a.answers[a.idx] = choice }
  })
}

export function goTo(attemptId: string, idx: number) {
  write((d) => { const a = d.attempts.find((x) => x.id === attemptId); if (a && a.status === 'in_progress') a.idx = idx })
}

export function submit(attemptId: string) {
  if (!navigator.onLine) throw new Error('Connexion perdue. Vérifiez votre réseau.')
  const cur = read().attempts.find((x) => x.id === attemptId)
  if (!cur || cur.status === 'done') throw new Error('Participation déjà enregistrée.')
  const w = windowAt(cur.startedAt)
  if (Date.now() >= w.end) throw new Error('Le temps est écoulé pour ce défi.')
  const qs = dailyQuestions(cur.windowId)
  write((d) => {
    const a = d.attempts.find((x) => x.id === attemptId)
    if (!a) return
    a.correct = a.answers.filter((v, i) => v === qs[i].a).length
    a.score = a.correct * RULES.pointsPerCorrect
    a.status = 'done'
    a.finishedAt = Date.now()
  })
}
