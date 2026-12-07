import { read, write } from './db'
import { PLANS } from '../config/rules'
import { supabase } from './supabase'
import { check, reportError, toMessage, toPost, uploadIfData } from './sync'

export const fileToDataUrl = (file: File, max = 640) => new Promise<string>((res, rej) => {
  if (!file.type.startsWith('image/')) { rej(new Error('Le fichier doit être une image.')); return }
  const img = new Image()
  const url = URL.createObjectURL(file)
  img.onload = () => {
    const k = Math.min(1, max / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
    URL.revokeObjectURL(url)
    res(c.toDataURL('image/jpeg', 0.72))
  }
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Image illisible.')) }
  img.src = url
})

export async function sendMessage(duoId: string, from: string, text: string, photo?: string) {
  const t = text.trim()
  if (!t && !photo) return
  const duo = read().duos.find((x) => x.id === duoId)
  if (!duo || (duo.ownerId !== from && duo.partnerId !== from)) throw new Error('Accès refusé à cette conversation.')
  const url = await uploadIfData(from, photo)
  const row = check(await supabase.from('messages').insert({ duo_id: Number(duoId), sender_id: from, body: t, photo_url: url ?? null, read_by: [from] }).select('*').single())
  write((d) => { if (!d.messages.some((m) => m.id === row.id)) d.messages.push(toMessage(row)) })
}

export function markRead(duoId: string, userId: string) {
  const need = read().messages.some((m) => m.duoId === duoId && !m.readBy.includes(userId))
  if (!need) return
  write((d) => { d.messages.forEach((m) => { if (m.duoId === duoId && !m.readBy.includes(userId)) m.readBy.push(userId) }) })
  supabase.rpc('mark_messages_read', { p_duo: Number(duoId) }).then(({ error }) => { if (error) reportError(error) })
}

export async function addPost(duoId: string, author: string, text: string, photo?: string) {
  if (!text.trim() && !photo) throw new Error('Ajoutez un texte ou une photo.')
  const url = await uploadIfData(author, photo)
  const row = check(await supabase.from('posts').insert({ duo_id: Number(duoId), author_id: author, body: text.trim(), photo_url: url ?? null }).select('*').single())
  write((d) => { if (!d.posts.some((p) => p.id === row.id)) d.posts.push(toPost(row)) })
}
export async function editPost(id: string, author: string, text: string) {
  const row = check(await supabase.from('posts').update({ body: text.trim(), edited_at: new Date().toISOString() }).eq('id', id).eq('author_id', author).select('*').single())
  write((d) => { const i = d.posts.findIndex((x) => x.id === id); if (i >= 0) d.posts[i] = toPost(row) })
}
export async function deletePost(id: string, author: string) {
  check(await supabase.from('posts').delete().eq('id', id).eq('author_id', author))
  write((d) => { d.posts = d.posts.filter((x) => x.id !== id) })
}

export async function toggleEvent(userId: string, id: string) {
  const had = (read().registrations[userId] ?? []).includes(id)
  write((d) => { const l = d.registrations[userId] ?? []; d.registrations[userId] = had ? l.filter((x) => x !== id) : [...l, id] })
  const res = had
    ? await supabase.from('event_registrations').delete().eq('user_id', userId).eq('event_id', id)
    : await supabase.from('event_registrations').insert({ user_id: userId, event_id: id })
  if (res.error) {
    write((d) => { const l = d.registrations[userId] ?? []; d.registrations[userId] = had ? [...l, id] : l.filter((x) => x !== id) })
    throw new Error(res.error.message)
  }
}

export async function createTransaction(userId: string, planId: string, operator: string, phone: string) {
  const plan = PLANS.find((p) => p.id === planId)
  if (!plan) throw new Error('Formule inconnue.')
  if (!/^6\d{8}$/.test(phone.replace(/\s/g, ''))) throw new Error('Numéro invalide : 6XX XX XX XX')
  const row = check(await supabase.from('transactions').insert({ user_id: userId, plan_id: planId, amount: plan.price, operator, phone: phone.replace(/\s/g, ''), status: 'failed', reason: 'Aucun prestataire de paiement n’est encore configuré : aucun montant n’a été débité.' }).select('*').single())
  write((d) => { d.transactions.unshift({ id: row.id, userId, planId, amount: row.amount, operator, phone: row.phone, status: 'failed', reason: row.reason, createdAt: Date.parse(row.created_at) }) })
}

let deferred: any = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event('bdl-pwa')) })
window.addEventListener('appinstalled', () => { deferred = null; window.dispatchEvent(new Event('bdl-pwa')) })
export const canInstall = () => !!deferred
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
export async function promptInstall() {
  if (!deferred) return false
  deferred.prompt()
  const r = await deferred.userChoice
  deferred = null
  window.dispatchEvent(new Event('bdl-pwa'))
  return r.outcome === 'accepted'
}

export const notifSupported = () => 'Notification' in window
export const notifPermission = () => (notifSupported() ? Notification.permission : 'denied')
export const askNotif = async () => (notifSupported() ? Notification.requestPermission() : 'denied')
export async function notify(title: string, body: string) {
  if (notifPermission() !== 'granted') return
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg) reg.showNotification(title, { body, icon: '/icons/icon-192.png' })
  else new Notification(title, { body, icon: '/icons/icon-192.png' })
}
