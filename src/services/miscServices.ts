import { read, uid, write } from './db'
import { PLANS } from '../config/rules'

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

export function sendMessage(duoId: string, from: string, text: string, photo?: string) {
  const t = text.trim()
  if (!t && !photo) return
  write((d) => {
    const duo = d.duos.find((x) => x.id === duoId)
    if (!duo || (duo.ownerId !== from && duo.partnerId !== from)) throw new Error('Accès refusé à cette conversation.')
    d.messages.push({ id: uid(), duoId, from, text: t, photo, at: Date.now(), readBy: [from] })
  })
}

export function markRead(duoId: string, userId: string) {
  const need = read().messages.some((m) => m.duoId === duoId && !m.readBy.includes(userId))
  if (!need) return
  write((d) => { d.messages.forEach((m) => { if (m.duoId === duoId && !m.readBy.includes(userId)) m.readBy.push(userId) }) })
}

export function addPost(duoId: string, author: string, text: string, photo?: string) {
  if (!text.trim() && !photo) throw new Error('Ajoutez un texte ou une photo.')
  write((d) => { d.posts.push({ id: uid(), duoId, author, text: text.trim(), photo, at: Date.now() }) })
}
export function editPost(id: string, author: string, text: string) {
  write((d) => { const p = d.posts.find((x) => x.id === id && x.author === author); if (p) { p.text = text.trim(); p.edited = Date.now() } })
}
export function deletePost(id: string, author: string) {
  write((d) => { d.posts = d.posts.filter((x) => !(x.id === id && x.author === author)) })
}

export function toggleEvent(userId: string, id: string) {
  write((d) => {
    const l = d.registrations[userId] ?? []
    d.registrations[userId] = l.includes(id) ? l.filter((x) => x !== id) : [...l, id]
  })
}

export function createTransaction(userId: string, planId: string, operator: string, phone: string) {
  const plan = PLANS.find((p) => p.id === planId)
  if (!plan) throw new Error('Formule inconnue.')
  if (!/^6\d{8}$/.test(phone.replace(/\s/g, ''))) throw new Error('Numéro invalide : 6XX XX XX XX')
  write((d) => {
    d.transactions.push({ id: uid(), userId, planId, amount: plan.price, operator, phone: phone.replace(/\s/g, ''), status: 'failed', reason: 'Aucun prestataire de paiement n’est encore configuré : aucun montant n’a été débité.', createdAt: Date.now() })
  })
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
