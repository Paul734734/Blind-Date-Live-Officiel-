import { Duo, Message, Post, Qualification, Transaction, User } from '../types'
import { MEDIA_BUCKET, supabase } from './supabase'
import { read, reset, write } from './db'

// ---------- Erreurs : toute écriture « en arrière-plan » signale l'échec à l'interface ----------
export const errorMessage = (e: unknown) => {
  const m = (e as { message?: string } | null)?.message
  return m && typeof m === 'string' ? m : 'Une erreur est survenue. Réessayez.'
}
export const reportError = (e: unknown) => window.dispatchEvent(new CustomEvent('bdl-error', { detail: errorMessage(e) }))
export function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

// ---------- Mappage lignes SQL → types de l'interface ----------
type Row = Record<string, any>
const ms = (v: string | null | undefined) => (v ? Date.parse(v) : 0)

export const toUser = (r: Row): User => ({
  id: r.id, email: r.email ?? '', role: r.role ?? 'user', firstName: r.first_name ?? '', birthDate: r.birth_date ?? '',
  gender: r.gender ?? '', city: r.city ?? '', avatar: r.avatar_url ?? '', bio: r.bio ?? '', interests: r.interests ?? [], discovery: r.discovery ?? '',
  notif: { games: true, duo: true, results: true, live: true, ...(r.notif ?? {}) },
  onboardingStep: r.onboarding_step ?? 0, onboardingDone: !!r.onboarding_done, createdAt: ms(r.created_at)
})
/** Profil limité d'un·e partenaire (duo_mates) : jamais d'email ni de date de naissance. */
const mateToUser = (r: Row): User => ({ ...toUser({ ...r, onboarding_done: true }), email: '' })

export const toDuo = (r: Row): Duo => {
  const awaiting = r.status === 'awaiting_confirm' // côté interface : « pending » + requestFrom
  return {
    id: String(r.id), code: (r.code ?? '').trim(), codeExpiresAt: ms(r.code_expires_at), ownerId: r.owner_id,
    partnerId: awaiting ? null : r.partner_id ?? null, requestFrom: awaiting ? r.partner_id : null,
    status: awaiting ? 'pending' : r.status, name: r.name ?? '', photo: r.photo_url ?? '',
    createdAt: ms(r.created_at), activatedAt: r.activated_at ? ms(r.activated_at) : null, endedAt: r.ended_at ? ms(r.ended_at) : null,
    log: Array.isArray(r.log) ? r.log.map((l: Row) => ({ at: Number(l.at), text: String(l.text) })) : []
  }
}
export const toMessage = (r: Row): Message => ({ id: r.id, duoId: String(r.duo_id), from: r.sender_id, text: r.body ?? '', photo: r.photo_url ?? undefined, at: ms(r.created_at), readBy: r.read_by ?? [] })
export const toPost = (r: Row): Post => ({ id: r.id, duoId: String(r.duo_id), author: r.author_id, text: r.body ?? '', photo: r.photo_url ?? undefined, at: ms(r.created_at), edited: r.edited_at ? ms(r.edited_at) : undefined })
const toTx = (r: Row): Transaction => ({ id: r.id, userId: r.user_id, planId: r.plan_id, amount: r.amount, operator: r.operator, phone: r.phone, status: 'failed', reason: r.reason, createdAt: ms(r.created_at) })

// ---------- Photos : data-URL (sélecteur) → Supabase Storage ----------
const isData = (v?: string | null) => !!v && v.startsWith('data:')
export async function uploadIfData(userId: string, value: string | undefined | null): Promise<string | undefined> {
  if (!value) return undefined
  if (!isData(value)) return value
  const blob = await (await fetch(value)).blob()
  const path = `${userId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new Error(`Envoi de la photo impossible : ${error.message}`)
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl
}

// ---------- Chargement ----------
export async function loadProfile(userId: string) {
  const u = toUser(check(await supabase.from('profiles').select('*').eq('id', userId).single()) as Row)
  write((d) => { d.users = [u, ...d.users.filter((x) => x.id !== userId)] })
  return u
}

/** Duo en cours + profil du/de la partenaire, puis (si confirmé) messages et souvenirs. */
export async function loadDuo() {
  const me = read().sessionUserId
  if (!me) return
  const [duos, mates] = await Promise.all([
    supabase.from('duos').select('*').neq('status', 'ended').then(check),
    supabase.rpc('duo_mates').then(check)
  ])
  write((d) => {
    d.duos = (duos as Row[]).map(toDuo)
    d.users = [...d.users.filter((u) => u.id === me), ...(mates as Row[]).map(mateToUser)]
  })
  await loadDuoContent()
}

export async function loadDuoContent() {
  const me = read().sessionUserId
  const duo = read().duos.find((x) => x.ownerId === me || x.partnerId === me)
  if (!duo || duo.status === 'pending') { write((d) => { d.messages = []; d.posts = [] }); return }
  const [msgs, posts] = await Promise.all([
    supabase.from('messages').select('*').eq('duo_id', Number(duo.id)).order('created_at', { ascending: false }).limit(500).then(check),
    supabase.from('posts').select('*').eq('duo_id', Number(duo.id)).order('created_at', { ascending: false }).limit(200).then(check)
  ])
  write((d) => { d.messages = (msgs as Row[]).map(toMessage).reverse(); d.posts = (posts as Row[]).map(toPost) })
}

export async function hydrate(userId: string) {
  write((d) => { d.sessionUserId = userId })
  await loadProfile(userId)
  const [regs, txs, freezes] = await Promise.all([
    supabase.from('event_registrations').select('event_id').then(check),
    supabase.from('transactions').select('*').order('created_at', { ascending: false }).then(check),
    supabase.from('weekly_freezes').select('*').order('frozen_at', { ascending: true }).limit(26).then(check)
  ])
  write((d) => {
    d.registrations = { [userId]: (regs as Row[]).map((r) => r.event_id) }
    d.transactions = (txs as Row[]).map(toTx)
    d.history = (freezes as Row[]).map((f): Qualification => ({
      weekId: f.week_id, closedAt: ms(f.frozen_at),
      top: (f.snapshot as Row[]).slice(0, 6).map((s) => ({ duoId: String(s.duoId), name: s.name, score: s.score }))
    }))
  })
  await loadDuo()
}

// ---------- Temps réel : chat, souvenirs, changements du duo ----------
let channel: ReturnType<typeof supabase.channel> | null = null
export function startRealtime(userId: string) {
  stopRealtime()
  const debounce = (fn: () => Promise<void>) => { let t: ReturnType<typeof setTimeout>; return () => { clearTimeout(t); t = setTimeout(() => { fn().catch(() => undefined) }, 150) } }
  const onDuo = debounce(loadDuo), onContent = debounce(loadDuoContent)
  channel = supabase.channel(`bdl-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'duos' }, onDuo)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, onContent)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, onContent)
    .subscribe()
}
export function stopRealtime() { if (channel) { supabase.removeChannel(channel); channel = null } }
export const clearLocal = () => { stopRealtime(); reset(true) }
