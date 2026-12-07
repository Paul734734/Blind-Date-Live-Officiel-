import { DB, Duo, DuoStatus } from '../types'
import { read, write } from './db'
import { supabase } from './supabase'
import { check, loadDuo, toDuo, uploadIfData } from './sync'

export const duoOf = (d: DB, userId: string) => d.duos.find((x) => x.status !== 'ended' && (x.ownerId === userId || x.partnerId === userId))
export const requestOf = (d: DB, userId: string) => d.duos.find((x) => x.status === 'pending' && x.requestFrom === userId)
export const memberName = (d: DB, id: string | null) => d.users.find((u) => u.id === id)?.firstName || 'Partenaire'
export const partnerOf = (d: DB, duo: Duo, userId: string) => d.users.find((u) => u.id === (duo.ownerId === userId ? duo.partnerId : duo.ownerId))
export const duoLabel = (d: DB, duo: Duo) => duo.name || `${memberName(d, duo.ownerId)} & ${duo.partnerId ? memberName(d, duo.partnerId) : '…'}`

// Toute la logique (un seul duo par personne, expiration du code, confirmation…) vit dans les
// fonctions SQL de supabase/migrations/0001 : le client ne peut pas la contourner.
const rpc = async (fn: string, args?: Record<string, unknown>) => { check(await supabase.rpc(fn, args)); await loadDuo() }

export const createDuo = () => rpc('create_duo')
export const requestJoin = (_userId: string, code: string) => rpc('request_join', { p_code: code.trim() })
export const respondRequest = (_ownerId: string, accept: boolean) => rpc('respond_request', { p_accept: accept })
export const cancelRequest = () => rpc('cancel_request')
export const renewCode = () => rpc('renew_code')
export const leaveDuo = () => rpc('leave_duo')

/** Aperçu avant de rejoindre : prénom du créateur du duo. */
export async function lookupCode(code: string): Promise<{ ownerName: string }> {
  const c = code.trim().toUpperCase()
  if (c.length !== 6) throw new Error('Le code contient 6 caractères.')
  return { ownerName: check(await supabase.rpc('lookup_duo_code', { p_code: c })) as string }
}

/** Nom / photo du duo (modifiables par les deux partenaires). */
export async function updateDuo(id: string, patch: Partial<Pick<Duo, 'name' | 'photo'>>) {
  const before = read().duos.find((x) => x.id === id)
  write((d) => { const t = d.duos.find((x) => x.id === id); if (t) Object.assign(t, patch) })
  try {
    const row: Record<string, string> = {}
    if (patch.name !== undefined) row.name = patch.name
    if (patch.photo !== undefined) row.photo_url = (await uploadIfData(read().sessionUserId as string, patch.photo)) ?? ''
    const { data, error } = await supabase.from('duos').update(row).eq('id', Number(id)).select('*').single()
    if (error || !data) throw new Error(error?.message ?? 'Modification refusée.')
    const fresh = toDuo(data)
    write((d) => { const t = d.duos.find((x) => x.id === id); if (t) { t.name = fresh.name; t.photo = fresh.photo } })
  } catch (e) {
    if (before) write((d) => { const t = d.duos.find((x) => x.id === id); if (t) Object.assign(t, before) })
    throw e
  }
}

export const STATUS_LABEL: Record<DuoStatus, string> = { pending: 'En attente', active: 'Actif', suspended: 'Suspendu', qualified: 'Qualifié', standby: 'Stand-by', ended: 'Terminé' }
