import { DB, Duo, DuoStatus } from '../types'
import { RULES } from '../config/rules'
import { read, uid, write } from './db'

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const genCode = (d: DB) => {
  const used = new Set(d.duos.map((x) => x.code))
  let c = ''
  do { c = Array.from({ length: RULES.duoCodeLength }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('') } while (used.has(c))
  return c
}

export const duoOf = (d: DB, userId: string) => d.duos.find((x) => x.status !== 'ended' && (x.ownerId === userId || x.partnerId === userId))
export const requestOf = (d: DB, userId: string) => d.duos.find((x) => x.status === 'pending' && x.requestFrom === userId)
export const memberName = (d: DB, id: string | null) => d.users.find((u) => u.id === id)?.firstName || 'Partenaire'
export const partnerOf = (d: DB, duo: Duo, userId: string) => d.users.find((u) => u.id === (duo.ownerId === userId ? duo.partnerId : duo.ownerId))
export const duoLabel = (d: DB, duo: Duo) => duo.name || `${memberName(d, duo.ownerId)} & ${duo.partnerId ? memberName(d, duo.partnerId) : '…'}`

const log = (duo: Duo, text: string) => duo.log.push({ at: Date.now(), text })

export function createDuo(userId: string) {
  const d = read()
  if (duoOf(d, userId)) throw new Error('Vous appartenez déjà à un duo actif.')
  if (requestOf(d, userId)) throw new Error('Vous avez déjà une demande en cours.')
  write((db) => {
    const duo: Duo = { id: uid(), code: genCode(db), codeExpiresAt: Date.now() + RULES.duoCodeTtlHours * 3600000, ownerId: userId, partnerId: null, requestFrom: null, status: 'pending', name: '', photo: '', createdAt: Date.now(), activatedAt: null, endedAt: null, log: [] }
    log(duo, 'Duo créé')
    db.duos.push(duo)
  })
}

export function lookupCode(code: string) {
  const d = read()
  const c = code.trim().toUpperCase()
  if (c.length !== RULES.duoCodeLength) throw new Error(`Le code contient ${RULES.duoCodeLength} caractères.`)
  const duo = d.duos.find((x) => x.code === c && x.status === 'pending')
  if (!duo) throw new Error('Code invalide ou déjà utilisé.')
  if (duo.codeExpiresAt < Date.now()) throw new Error('Ce code a expiré. Demandez-en un nouveau à votre partenaire.')
  return { duo, owner: d.users.find((u) => u.id === duo.ownerId) }
}

export function requestJoin(userId: string, code: string) {
  const d = read()
  if (duoOf(d, userId)) throw new Error('Vous appartenez déjà à un duo actif.')
  const { duo } = lookupCode(code)
  if (duo.ownerId === userId) throw new Error('Ce code est le vôtre : partagez-le avec votre partenaire.')
  if (duo.requestFrom) throw new Error('Une demande est déjà en attente pour ce duo.')
  write((db) => {
    const t = db.duos.find((x) => x.id === duo.id)
    if (t) { t.requestFrom = userId; log(t, 'Demande d’association reçue') }
  })
}

export function respondRequest(ownerId: string, accept: boolean) {
  write((db) => {
    const t = db.duos.find((x) => x.ownerId === ownerId && x.status === 'pending' && x.requestFrom)
    if (!t) return
    if (accept && !duoOf(db, t.requestFrom as string)) {
      t.partnerId = t.requestFrom
      t.status = 'active'
      t.activatedAt = Date.now()
      log(t, 'Duo confirmé par les deux partenaires')
    } else log(t, 'Demande refusée')
    t.requestFrom = null
  })
}

export function cancelRequest(userId: string) {
  write((db) => { const t = requestOf(db, userId); if (t) t.requestFrom = null })
}

export function renewCode(ownerId: string) {
  write((db) => {
    const t = db.duos.find((x) => x.ownerId === ownerId && x.status === 'pending')
    if (t) { t.code = genCode(db); t.codeExpiresAt = Date.now() + RULES.duoCodeTtlHours * 3600000; log(t, 'Nouveau code généré') }
  })
}

export function leaveDuo(userId: string) {
  write((db) => {
    const t = duoOf(db, userId)
    if (t) { t.status = 'ended'; t.endedAt = Date.now(); t.requestFrom = null; log(t, 'Duo quitté') }
  })
}

export function updateDuo(id: string, patch: Partial<Duo>) {
  write((db) => { const t = db.duos.find((x) => x.id === id); if (t) Object.assign(t, patch) })
}

export const STATUS_LABEL: Record<DuoStatus, string> = { pending: 'En attente', active: 'Actif', suspended: 'Suspendu', qualified: 'Qualifié', standby: 'Stand-by', ended: 'Terminé' }
